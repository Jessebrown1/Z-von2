/*
  Reads a product's own data (weight, fabric words, fit, category) and works
  out what a shopper actually wants to know: how it feels, when to wear it in
  Ghana's weather, which size to pick, and how to look after it.
  Pure functions, no React, so they are easy to reason about and test.
*/

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];

const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));

function textOf(product) {
  return [product.name, product.description, ...(product.details || [])].join(' ').toLowerCase();
}

const has = (text, ...words) => words.some((w) => text.includes(w));

/** Collapses free-text fits ("Oversized fit, relaxed, slightly boxy") into one of five cuts. */
export function normalizeFit(fit) {
  const f = (fit || '').toLowerCase();
  if (has(f, 'oversized', 'boxy')) return 'oversized';
  if (has(f, 'relaxed', 'loose', 'wide')) return 'relaxed';
  if (has(f, 'tailored', 'structured')) return 'tailored';
  if (has(f, 'slim', 'fitted', 'skinny')) return 'slim';
  return 'true';
}

const FIT_LABEL = {
  oversized: 'Oversized',
  relaxed: 'Relaxed',
  tailored: 'Tailored',
  slim: 'Slim',
  true: 'True to size',
};

function materialOf(text) {
  // outer fabric first: a shell with a satin lining is a shell
  if (has(text, 'technical', 'shell', 'dwr', 'nylon', 'polyester')) return 'technical';
  if (has(text, 'satin', 'silk')) return 'satin';
  if (has(text, 'linen')) return 'linen';
  if (has(text, 'denim')) return 'denim';
  if (has(text, 'canvas')) return 'canvas';
  if (has(text, 'leather')) return 'leather';
  if (has(text, 'wool', 'knit')) return 'wool';
  if (has(text, 'rib')) return 'rib';
  if (has(text, 'twill')) return 'twill';
  if (has(text, 'cotton', 'jersey', 'fleece')) return 'cotton';
  return null;
}

/** Five 0 to 100 meters; any we can't judge from the data are left out. */
function feelMeters(product, text, material, fit, isAccessory) {
  const gsm = product.weightGsm;
  const meters = [];

  if (gsm) {
    const weight = clamp(((gsm - 100) / 450) * 100);
    let breath = 100 - weight;
    if (material === 'satin' || material === 'linen') breath += 20;
    if (material === 'technical' || material === 'leather') breath -= 30;
    if (has(text, 'mercerized', 'mercerised')) breath += 8;
    let warmth = weight;
    if (has(text, 'brushed cotton', 'brushed fleece', 'fleece', 'quilted', 'lined', 'lining')) warmth += 15;
    if (material === 'technical') warmth += 10;

    meters.push(
      { key: 'weight', label: 'Weight', value: weight, low: 'Light', high: 'Heavy' },
      { key: 'breath', label: 'Breathability', value: clamp(breath, 5, 98), low: 'Holds heat', high: 'Airy' },
      { key: 'warmth', label: 'Warmth', value: clamp(warmth, 5, 98), low: 'Cool', high: 'Warm' }
    );
  }

  let structure = 50;
  if (fit === 'tailored') structure += 30;
  if (fit === 'oversized' || fit === 'relaxed') structure -= 10;
  if (has(text, 'structured', 'canvas', 'twill', 'technical', 'shell', 'crease', 'pressed')) structure += 20;
  if (has(text, 'fluid', 'bias', 'satin', 'drape')) structure -= 30;
  // heavy fabric holds its shape on its own; very light fabric falls
  if (gsm >= 350) structure += 15;
  else if (gsm && gsm < 160) structure -= 10;
  if (material === 'rib') structure -= 15;
  meters.push({ key: 'structure', label: 'Structure', value: clamp(structure, 5, 98), low: 'Fluid', high: 'Holds its shape' });

  if (!isAccessory) {
    let stretch = 15;
    if (has(text, 'stretch', 'elastane', 'spandex', 'lycra')) stretch = 80;
    else if (material === 'rib') stretch = 70;
    else if (material === 'cotton' && (product.weightGsm || 0) < 260) stretch = 30;
    if (has(text, 'bias')) stretch += 15;
    meters.push({ key: 'stretch', label: 'Stretch', value: clamp(stretch, 5, 95), low: 'Firm', high: 'Stretchy' });
  }

  return meters;
}

/** When to wear it, written for Ghana's climate and aware of the season. */
function climate(product, material, month) {
  const gsm = product.weightGsm;
  const harmattan = month === 11 || month <= 1; // Dec, Jan, Feb
  if (!gsm) return null;

  if (gsm < 200 || ((material === 'satin' || material === 'linen') && gsm < 260)) {
    return {
      tag: 'Heat ready',
      text: 'Light and quick to breathe, made for warm afternoons and humid evenings out.',
      season: harmattan ? 'Layer it on Harmattan mornings, then wear it on its own once the sun is up.' : null,
    };
  }
  if (gsm < 350) {
    return {
      tag: 'All day',
      text: 'A midweight that handles a warm afternoon and a cold air conditioned office in the same day.',
      season: harmattan ? 'Good on its own for Harmattan mornings, easy to wear through the afternoon.' : null,
    };
  }
  return {
    tag: harmattan ? 'Harmattan ready' : 'Evenings and travel',
    text: 'Heavyweight and substantial, best for evenings, flights, air conditioning and cooler mornings.',
    season: harmattan ? 'It is Harmattan season now, which is exactly when this piece earns its weight.' : null,
  };
}

function neighbour(size, sizes, step) {
  const ordered = SIZE_ORDER.filter((s) => sizes.includes(s));
  const i = ordered.indexOf(size);
  if (i === -1) return null;
  return ordered[i + step] || null;
}

/**
 * Size tip, personalised when we know a size they chose before (cart or
 * last pick), otherwise general advice for the cut.
 */
function sizeAdvice(product, fit, knownSize) {
  const sizes = product.sizes || [];
  const general = {
    oversized: 'Cut roomy on purpose. Take your usual size for the intended drape, or one down for a closer fit.',
    relaxed: 'Easy through the body. Your usual size gives the intended look; size down only if you like it close.',
    tailored: 'Sits close and sharp. If you are between sizes, take the larger one.',
    slim: 'Close to the body. If you are between sizes, take the larger one.',
    true: 'Runs true to size. Take the size you usually wear.',
  }[fit];

  if (!knownSize || !sizes.includes(knownSize.size)) return { text: general, personal: null };

  const down = neighbour(knownSize.size, sizes, -1);
  const up = neighbour(knownSize.size, sizes, 1);
  let personal;
  if (fit === 'oversized' || fit === 'relaxed') {
    personal = `You chose ${knownSize.size} for the ${knownSize.name}. ${knownSize.size} here gives the full relaxed drape${down ? `; ${down} sits closer` : ''}.`;
  } else if (fit === 'tailored' || fit === 'slim') {
    personal = `You chose ${knownSize.size} for the ${knownSize.name}. ${knownSize.size} should fit${up ? `; if you like room to move, go ${up}` : ''}.`;
  } else {
    personal = `You chose ${knownSize.size} for the ${knownSize.name}. Take ${knownSize.size} here too.`;
  }
  return { text: general, personal };
}

const CARE = {
  satin: ['Hand wash cold or dry clean', 'Hang to dry out of direct sun', 'Steam, do not iron directly'],
  linen: ['Machine wash cold, gentle', 'Line dry', 'Iron while slightly damp'],
  technical: ['Spot clean or gentle cold wash', 'Hang to dry', 'No fabric softener, it weakens the water repellent finish'],
  denim: ['Wash inside out, cold, and rarely', 'Line dry to keep the colour', 'Warm iron inside out'],
  canvas: ['Spot clean with a damp cloth', 'Air dry, keep its shape stuffed', 'Do not machine wash'],
  leather: ['Wipe with a dry cloth', 'Condition twice a year', 'Keep away from heat and rain'],
  wool: ['Hand wash cold or dry clean', 'Dry flat', 'Fold, do not hang'],
  rib: ['Machine wash cold', 'Dry flat to keep the rib', 'Do not tumble dry'],
  twill: ['Machine wash cold, inside out', 'Line dry', 'Warm iron'],
  cotton: ['Machine wash cold, inside out', 'Line dry in the shade to keep the colour', 'Warm iron inside out, avoid any print'],
};

/**
 * The fabric line to show as "Material": the first detail that names a
 * fabric, skipping lines like "480 GSM" or "Unisex" that admins sometimes
 * put first.
 */
export function materialLine(product) {
  const details = product.details || [];
  const fabric = details.find((d) => materialOf(d.toLowerCase()));
  const fallback = details.find((d) => !/\bgsm\b|\bfit\b|unisex|oversized/i.test(d));
  const line = fabric || fallback || null;
  return line ? line.charAt(0).toUpperCase() + line.slice(1) : null;
}

/** Everything the DNA panel needs, worked out from the product. */
export function buildInsights(product, { knownSize = null, month = new Date().getMonth() } = {}) {
  const text = textOf(product);
  const isAccessory = product.category === 'Accessories';
  // silhouette counts too: "Relaxed" fit with an "Oversized" silhouette is oversized
  const fit = normalizeFit(`${product.fit || ''} ${product.silhouette || ''}`);
  const material = materialOf(text);

  return {
    fit,
    fitLabel: FIT_LABEL[fit],
    meters: feelMeters(product, text, material, fit, isAccessory),
    climate: isAccessory ? null : climate(product, material, month),
    size: isAccessory || !(product.sizes?.length > 1) ? null : sizeAdvice(product, fit, knownSize),
    care: material ? CARE[material] : null,
  };
}

/** The most recent size the shopper picked for a different garment, from their cart. */
export function knownSizeFromCart(items, product) {
  const pick = [...(items || [])]
    .reverse()
    .find((item) => item.productId !== product.id && item.size && SIZE_ORDER.includes(item.size));
  return pick ? { size: pick.size, name: pick.name } : null;
}
