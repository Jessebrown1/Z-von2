/*
  Maps a body pose (MediaPipe landmarks) to where a garment image should be
  drawn. Garment photos are cut out and tightly cropped by Cloudinary, so
  each garment type only needs two numbers: how much of the image width the
  wearer's shoulders (or hips) span, and how far down the image that line is.
  These were measured from the ZÉVON product photos.
*/

import { tryOnImage } from '../../utils/helpers';

// MediaPipe pose landmark indexes
const L_SHOULDER = 11;
const R_SHOULDER = 12;
const L_HIP = 23;
const R_HIP = 24;

const PROFILES = {
  tee: { anchor: 'shoulders', span: 0.5, lineY: 0.1 },
  hoodie: { anchor: 'shoulders', span: 0.52, lineY: 0.34 },
  jacket: { anchor: 'shoulders', span: 0.52, lineY: 0.1 },
  dress: { anchor: 'shoulders', span: 0.56, lineY: 0.06 },
  bottoms: { anchor: 'hips', span: 0.6, lineY: 0.03 },
  bag: { anchor: 'bag' },
};

/** Which fitting profile a product uses, or null if it can't be tried on. */
export function profileFor(product) {
  const category = (product.category || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  if (category === 'hoodies' || name.includes('hoodie')) return PROFILES.hoodie;
  if (category === 'outerwear') return PROFILES.jacket;
  if (category === 'dresses') return PROFILES.dress;
  if (category === 'bottoms' || category === 'skirts') return PROFILES.bottoms;
  if (category === 'accessories') {
    if (/(tote|bag)/.test(name)) return PROFILES.bag;
    return null; // rings, caps etc. aren't supported
  }
  return PROFILES.tee; // T-Shirts, Tops and anything shirt-like
}

/** True when a product has a real photo and a garment type we can fit. */
export function canTryOn(product) {
  return Boolean(product && profileFor(product) && tryOnImage(product.images?.[0]));
}

const point = (landmarks, i, W, H, mirror) => {
  const p = landmarks[i];
  return { x: (mirror ? 1 - p.x : p.x) * W, y: p.y * H, v: p.visibility ?? 1 };
};

/** Left-most / right-most pair on screen, and the line between them. */
function pair(a, b) {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  return {
    left,
    right,
    mid: { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 },
    width: Math.hypot(right.x - left.x, right.y - left.y),
    angle: Math.atan2(right.y - left.y, right.x - left.x),
    visible: Math.min(left.v, right.v),
  };
}

/**
 * Returns { x, y, w, angle, ax, ay, ref } describing the garment placement:
 * draw the image with width w, rotated by angle, so that the image point
 * (ax * w, ay * h) lands on (x, y). `ref` is a body measurement (px) that
 * user offsets are expressed in. Returns null when the body isn't visible.
 */
export function computeFit(landmarks, profile, W, H, mirror) {
  if (!landmarks || !profile) return null;
  const shoulders = pair(point(landmarks, L_SHOULDER, W, H, mirror), point(landmarks, R_SHOULDER, W, H, mirror));

  if (profile.anchor === 'hips') {
    const hips = pair(point(landmarks, L_HIP, W, H, mirror), point(landmarks, R_HIP, W, H, mirror));
    if (hips.visible < 0.4 || hips.width < 8) return null;
    // the waistband sits a little above the hip joints
    const torso = Math.hypot(shoulders.mid.x - hips.mid.x, shoulders.mid.y - hips.mid.y) || hips.width * 2;
    return {
      x: hips.mid.x,
      y: hips.mid.y - torso * 0.12,
      w: hips.width / profile.span,
      angle: hips.angle,
      ax: 0.5,
      ay: profile.lineY,
      ref: hips.width,
    };
  }

  if (shoulders.visible < 0.4 || shoulders.width < 8) return null;

  if (profile.anchor === 'bag') {
    // hangs from the shoulder on the right side of the picture
    return {
      x: shoulders.right.x,
      y: shoulders.right.y,
      w: shoulders.width * 0.85,
      angle: 0,
      ax: 0.42,
      ay: 0.02,
      ref: shoulders.width,
    };
  }

  return {
    x: shoulders.mid.x,
    y: shoulders.mid.y,
    w: shoulders.width / profile.span,
    angle: shoulders.angle,
    ax: 0.5,
    ay: profile.lineY,
    ref: shoulders.width,
  };
}

/** Eases the current placement toward the new one to stop jitter. */
export function smoothFit(prev, next, amount = 0.35) {
  if (!prev) return next;
  if (!next) return prev;
  const mix = (a, b) => a + (b - a) * amount;
  return { ...next, x: mix(prev.x, next.x), y: mix(prev.y, next.y), w: mix(prev.w, next.w), angle: mix(prev.angle, next.angle), ref: mix(prev.ref, next.ref) };
}

/** Draws the garment onto a 2D canvas context using a placement + user tweaks. */
export function drawGarment(ctx, img, fit, { scale = 1, dx = 0, dy = 0 } = {}) {
  if (!img || !fit) return;
  const w = fit.w * scale;
  const h = w * (img.naturalHeight / img.naturalWidth);
  ctx.save();
  ctx.translate(fit.x + dx * fit.ref, fit.y + dy * fit.ref);
  ctx.rotate(fit.angle);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(img, -fit.ax * w, -fit.ay * h, w, h);
  ctx.restore();
}
