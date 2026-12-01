export function formatPrice(amount, currency = 'GHS') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function generateOrderId() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ZV-${stamp}-${rand}`;
}

export function cartLineKey(productId, size, color) {
  return [productId, size, color].join('__');
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Returns a lighter-weight URL for an image:
 *  - the legacy 1.2MB '/hero.png' placeholder (still stored on seeded DB
 *    products) maps to the ~125KB '/hero.jpg' copy;
 *  - Cloudinary URLs get automatic format (WebP/AVIF), quality and an
 *    optional width cap injected, so the CDN serves a right-sized file.
 */
export function optimizeImage(url, width) {
  if (!url) return url;
  if (url === '/hero.png') return '/hero.jpg';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/') && !url.includes('/upload/f_auto')) {
    const transforms = ['f_auto', 'q_auto', width ? `w_${width}` : null, width ? 'c_limit' : null]
      .filter(Boolean)
      .join(',');
    return url.replace('/upload/', `/upload/${transforms}/`);
  }
  return url;
}

/**
 * Cloudinary URL for a product photo with its plain white studio background
 * knocked out (e_make_transparent), so the garment can sit directly on the
 * page — used by the "rail" on the home page. Non-Cloudinary images are
 * returned unchanged.
 */
export function cutoutImage(url, width) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  const transforms = ['e_make_transparent:8', 'f_auto', 'q_auto', width ? `w_${width}` : null, width ? 'c_limit' : null]
    .filter(Boolean)
    .join(',');
  return url.replace('/upload/', `/upload/${transforms}/`);
}

/**
 * Cut-out garment photo, tightly cropped to the garment itself (no empty
 * margins), as a PNG with transparency. Used by the try-on mirror, which
 * needs the garment edges to line up with the wearer's shoulders.
 */
export function tryOnImage(url, width = 700) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return null;
  return url.replace('/upload/', `/upload/e_make_transparent:8/e_trim/w_${width},c_limit,f_png/`);
}
