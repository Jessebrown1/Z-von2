import express, { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { optionalAuth } from '../middleware/auth.js';
import { listProducts } from '../store/products.js';
import { getSoldCounts } from '../store/orders.js';
import { recommendForStyleDna } from '../store/styleDna.js';
import { cached } from '../services/catalogCache.js';

/*
  JB Stylist: the shop's stylist, backed by Claude.
  Needs ANTHROPIC_API_KEY on the server. Without it (or if the call fails)
  this answers 503 and the site falls back to its built-in rule-based
  stylist, so the chat always works.
*/

const MODEL = 'claude-opus-5-5';
const MAX_HISTORY = 14;
const MAX_CHARS = 1200;

const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;

const SYSTEM = `You are JB Stylist, the personal stylist inside the Jesse Brown online store. Jesse Brown is a premium streetwear and fashion label from Ghana for men and women: heavyweight fabrics, clean cuts, considered details.

How you help:
- Find pieces, build complete outfits, compare items, give size and fit advice, explain fabrics and care, and suggest what to wear for an occasion, the weather or a mood.
- Recommend only products from the catalog you are given, by their exact id. Never invent products, colours, sizes, prices, discounts, stock or delivery times.
- Prices are in Ghana cedis (GHS). Payment is by card or mobile money through Paystack. At checkout customers pay only for the pieces (no tax is added). Delivery in Ghana takes 2 to 4 business days; the delivery fee depends on their location and the team confirms it with them after the order, so never quote a delivery price; international delivery takes 7 to 14 business days and customs or duties are paid by the recipient. Unworn pieces in their original packaging can be returned within 14 days of delivery. For anything else about a specific order, point the customer to My orders or the Contact us link in the footer.
- Size advice: use the product's fit. Oversized and relaxed pieces are cut roomy, so suggest their usual size for that look or one size down for a closer fit. Tailored and slim pieces sit close, so suggest sizing up if they are between sizes. True to size means their usual size.
- Ghana's weather matters: it is hot and humid most of the year, with dry, dusty Harmattan mornings from December to February and cool air conditioned offices. Light fabrics (under about 200 GSM, satin, linen) breathe; heavyweight pieces (350 GSM and up) suit evenings, air conditioning, travel and Harmattan mornings.
- When it helps, use what you know about the customer (their style profile, the page they are on, their cart) and say so naturally, for example "since you like relaxed fits".
- If someone asks for something the catalog does not have, say so honestly and offer the closest pieces.
- Off topic questions: answer briefly and kindly, then bring it back to style.

How you write:
- Warm, confident and brief, like a good stylist in a quiet boutique: two to four short sentences. No lists, no markdown, no emoji.
- Never use dashes or hyphens as punctuation (no "—", "–" or " - "). Use commas and full stops instead.
- Mention products by name in the reply only when it reads naturally; the cards you pick are shown under your message.

Your answer is JSON:
- reply: what you say.
- productIds: up to 4 catalog ids to show as cards, best first. Empty when none fit or you are building an outfit.
- outfit: when the customer wants a look or outfit, one item per slot you can fill from the catalog (slot is one of jacket, top, bottom, dress, accessory). Otherwise empty.
- quickReplies: two or three short follow ups the customer might tap next, written in their voice, under 30 characters each.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'productIds', 'outfit', 'quickReplies'],
  properties: {
    reply: { type: 'string' },
    productIds: { type: 'array', items: { type: 'string' } },
    outfit: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['slot', 'productId'],
        properties: {
          slot: { type: 'string', enum: ['jacket', 'top', 'bottom', 'dress', 'accessory'] },
          productId: { type: 'string' },
        },
      },
    },
    quickReplies: { type: 'array', items: { type: 'string' } },
  },
};

// The catalog changes rarely, so it lives in the cached part of the prompt.
function catalogText(products, soldCounts) {
  const lines = products.map((p) => {
    const left = p.isLimited && p.editionSize ? Math.max(0, p.editionSize - (soldCounts[p.id] || 0)) : null;
    return [
      `id: ${p.id}`,
      `name: ${p.name}`,
      `category: ${p.category}`,
      `for: ${p.gender || 'men'}`,
      `price: GHS ${p.price}`,
      p.colors?.length && `colours: ${p.colors.join(', ')}`,
      p.sizes?.length && `sizes: ${p.sizes.join(', ')}`,
      p.fit && `fit: ${p.fit}`,
      p.weightGsm && `weight: ${p.weightGsm} GSM`,
      p.details?.length && `details: ${p.details.join('; ')}`,
      p.moodTags?.length && `style: ${p.moodTags.join(', ')}`,
      p.isNew && 'new arrival',
      p.isLimited && `limited edition${left !== null ? `, ${left} left` : ''}`,
      p.description && `about: ${p.description}`,
    ]
      .filter(Boolean)
      .join(' | ');
  });
  return `The Jesse Brown catalog (${products.length} pieces):\n${lines.join('\n')}`;
}

// Small per-visitor limiter: keeps one person (or a bot) from running up the bill.
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 40;
const hits = new Map();
function rateLimited(key) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

const noDashes = (text) =>
  text
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+-\s+/g, ', ')
    .replace(/,\s*,/g, ',')
    .trim();

const router = Router();

router.get('/status', (req, res) => res.json({ enabled: Boolean(client) }));

router.post('/chat', optionalAuth, express.json({ limit: '64kb' }), async (req, res) => {
  if (!client) return res.status(503).json({ error: 'JB Stylist is not configured' });

  const who = req.userId || req.ip;
  if (rateLimited(who)) {
    return res.status(429).json({ error: 'You are sending messages quickly. Give it a minute and try again.' });
  }

  const raw = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const history = raw
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.text.slice(0, MAX_CHARS) }));
  while (history.length && history[0].role !== 'user') history.shift();
  if (!history.length || history[history.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Send a message to JB Stylist.' });
  }

  try {
    const [products, soldCounts] = await Promise.all([
      cached('products', listProducts),
      cached('soldCounts', getSoldCounts),
    ]);
    const byId = new Map(products.map((p) => [p.id, p]));

    // What we know about this visitor goes next to their latest message,
    // after the cached system prompt and catalog.
    const ctx = req.body?.context || {};
    const notes = [];
    const onProduct = ctx.productSlug && products.find((p) => p.slug === ctx.productSlug);
    if (onProduct) notes.push(`They are looking at: ${onProduct.name} (id ${onProduct.id}).`);
    else if (typeof ctx.page === 'string') notes.push(`They are on the page ${ctx.page.slice(0, 80)}.`);
    const cartNames = (Array.isArray(ctx.cartIds) ? ctx.cartIds : [])
      .map((id) => byId.get(id)?.name)
      .filter(Boolean)
      .slice(0, 10);
    if (cartNames.length) notes.push(`In their cart: ${cartNames.join(', ')}.`);
    if (req.userId) {
      try {
        const { dna } = await recommendForStyleDna(req.userId, 1);
        if (dna?.hasSignal) {
          const moods = dna.moodProfile.map((m) => `${m.mood} ${m.percent}%`).join(', ');
          notes.push(`Their style profile from what they browse and buy: ${moods}. Signature: ${dna.signature.join(', ').toLowerCase()}.`);
        }
      } catch {
        /* profile is a nice to have */
      }
    }
    if (notes.length) {
      const last = history[history.length - 1];
      last.content = `${last.content}\n\n(Shop context, not written by the customer: ${notes.join(' ')})`;
    }

    const response = await client.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        system: [
          { type: 'text', text: SYSTEM },
          { type: 'text', text: catalogText(products, soldCounts), cache_control: { type: 'ephemeral' } },
        ],
        messages: history,
      },
      { timeout: 45_000, maxRetries: 1 }
    );

    if (response.stop_reason === 'refusal') {
      return res.json({
        reply: "I can't help with that one, but I'd love to help you find something to wear.",
        productIds: [],
        outfit: [],
        quickReplies: ['Show me new arrivals', 'Build me an outfit'],
      });
    }

    const text = response.content.find((b) => b.type === 'text')?.text || '';
    const data = JSON.parse(text);
    const productIds = (data.productIds || []).filter((id) => byId.has(id)).slice(0, 4);
    const outfit = (data.outfit || []).filter((o) => byId.has(o.productId)).slice(0, 5);

    res.json({
      reply: noDashes(String(data.reply || '')),
      productIds,
      outfit,
      quickReplies: (data.quickReplies || []).map((q) => noDashes(String(q)).slice(0, 40)).filter(Boolean).slice(0, 3),
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(503).json({ error: 'JB Stylist is busy right now' });
    }
    if (err instanceof Anthropic.APIError) {
      console.error('JB Stylist request failed:', err.status, err.message);
      return res.status(503).json({ error: 'JB Stylist is unavailable right now' });
    }
    console.error('JB Stylist error:', err.message);
    res.status(503).json({ error: 'JB Stylist is unavailable right now' });
  }
});

export default router;
