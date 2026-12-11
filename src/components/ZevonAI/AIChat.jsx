import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { askZevonAI } from '../../utils/aiApi';
import { useAuth } from '../../context/AuthContext';
import { processMessage, createConversationState, getQuickPrompts } from './aiEngine';
import AIMessage from './AIMessage';
import AIOutfitBuilder from './AIOutfitBuilder';

const GREETING = "I'm JB Stylist, your personal stylist. Tell me what you're looking for, or how you want to feel.";

export default function AIChat({ products, styleDna, isOpen, pendingMessage, onConsumePendingMessage }) {
  const [messages, setMessages] = useState([{ role: 'ai', text: GREETING, blocks: [] }]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [convState, setConvState] = useState(createConversationState());
  const { addItem, items: cartItems } = useCart();
  const location = useLocation();
  // once the smart stylist says it's unavailable, stop asking it this visit
  const remoteDown = useRef(false);
  const { isAuthenticated } = useAuth();
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  // A search bar (or anything else outside the panel) can open JB Stylist with
  // a starting message queued — send it once, then clear so it can't replay.
  useEffect(() => {
    if (isOpen && pendingMessage) {
      send(pendingMessage);
      onConsumePendingMessage?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pendingMessage]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isThinking]);

  const answerLocally = (userText) => {
    const result = processMessage({ message: userText, products, state: convState, styleDna });
    setConvState(result.state);
    return { role: 'ai', text: result.replyText, blocks: result.blocks };
  };

  // Turn the stylist's answer (product ids) into the cards the chat renders.
  const toMessage = (data) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const blocks = [];
    const outfit = (data.outfit || []).map((o) => [o.slot, byId.get(o.productId)]).filter(([, p]) => p);
    if (outfit.length) {
      const slots = Object.fromEntries(outfit);
      blocks.push({
        type: 'outfit',
        slots,
        total: outfit.reduce((sum, [, p]) => sum + p.price, 0),
        currency: outfit[0][1].currency,
      });
    }
    const items = (data.productIds || []).map((id) => byId.get(id)).filter(Boolean);
    if (items.length) blocks.push({ type: 'products', items });
    if (data.quickReplies?.length) {
      blocks.push({ type: 'quick-replies', options: data.quickReplies.map((label) => ({ label, tag: label })) });
    }
    return { role: 'ai', text: data.reply, blocks };
  };

  const send = async (rawText) => {
    const userText = (rawText ?? input).trim();
    if (!userText || isThinking) return;
    setInput('');
    const history = [...messages, { role: 'user', text: userText, blocks: [] }];
    setMessages(history);
    setIsThinking(true);

    let reply = null;
    if (!remoteDown.current) {
      try {
        const slug = location.pathname.match(/^\/product\/([^/]+)/)?.[1];
        const data = await askZevonAI({
          // the greeting is ours, not part of the conversation
          messages: history.slice(1).map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', text: m.text })),
          context: {
            page: location.pathname,
            productSlug: slug ? decodeURIComponent(slug) : undefined,
            cartIds: cartItems.map((item) => item.productId),
          },
        });
        reply = toMessage(data);
      } catch (err) {
        if (err.status === 429) {
          reply = { role: 'ai', text: err.message, blocks: [] };
        } else {
          if (err.status === 503 || err.status === 404) remoteDown.current = true;
        }
      }
    }

    if (!reply) {
      // built-in stylist: a short pause so it doesn't feel mechanical
      await new Promise((r) => setTimeout(r, 350 + Math.random() * 350));
      reply = answerLocally(userText);
    }
    setMessages((prev) => [...prev, reply]);
    setIsThinking(false);
  };

  const addProductToCart = (product) => {
    if (!isAuthenticated || !product) return;
    addItem(product, { size: product.sizes?.[0] || '', color: product.colors?.[0] || '', quantity: 1 });
  };

  const addLookToCart = (slots) => {
    if (!isAuthenticated) return;
    Object.values(slots)
      .filter(Boolean)
      .forEach((product) => addProductToCart(product));
  };

  return (
    <div className="ai-chat">
      {/* data-lenis-prevent: Lenis (global smooth-scroll) hijacks wheel input
          by default and would otherwise scroll the page behind this panel
          instead of the message list — this attribute makes Lenis back off
          and let the browser scroll this element natively. */}
      <div className="ai-chat-messages" ref={listRef} data-lenis-prevent>
        {messages.map((message, index) => (
          <AIMessage
            key={index}
            message={message}
            onAddProduct={addProductToCart}
            onAddLook={addLookToCart}
            onQuickReply={send}
            isAuthenticated={isAuthenticated}
          />
        ))}
        {isThinking && (
          <div className="ai-message ai-message--ai">
            <div className="ai-message-bubble ai-message-bubble--thinking">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
      </div>

      {messages.length === 1 && (
        <div className="ai-chat-quick-prompts">
          <AIOutfitBuilder onStart={send} />
          {getQuickPrompts().map((prompt) => (
            <button key={prompt} type="button" onClick={() => send(prompt)}>
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form
        className="ai-chat-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tell JB Stylist what you're looking for…"
          aria-label="Message JB Stylist"
        />
        <button type="submit" className="ai-chat-send" aria-label="Send" disabled={!input.trim() || isThinking}>
          &rarr;
        </button>
      </form>
    </div>
  );
}
