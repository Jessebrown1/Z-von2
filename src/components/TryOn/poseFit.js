/*
  The Jesse Brown try-on engine: maps a body pose (MediaPipe landmarks) to where a
  garment photo should be drawn, and draws it.

  Garment photos are cut out and tightly cropped by Cloudinary, so each
  garment type is described by a few numbers measured from the Jesse Brown photos:
    span   how much of the image width the shoulders (or hips) cover
    lineY  how far down the image that shoulder (or waist) line sits
    length where the hem should land on the body, as a share of a body
           measurement (torso, shoulder to knee, or waist to ankle)

  v2 adds: body-aware length (the garment stretches a little to end at the
  right place on *your* body), forearms drawn over the garment when they
  cross it, lighting matched to the room, and One Euro smoothing (steady
  when you stand still, no lag when you move).
*/

import { tryOnImage } from '../../utils/helpers';

// MediaPipe pose landmark indexes
const L_SHOULDER = 11;
const R_SHOULDER = 12;
const L_ELBOW = 13;
const R_ELBOW = 14;
const L_WRIST = 15;
const R_WRIST = 16;
const L_INDEX = 19;
const R_INDEX = 20;
const L_HIP = 23;
const R_HIP = 24;
const L_KNEE = 25;
const R_KNEE = 26;
const L_ANKLE = 27;
const R_ANKLE = 28;

// length.to: which body line the hem aims for; length.k: how far along it
const PROFILES = {
  tee: { anchor: 'shoulders', span: 0.5, lineY: 0.1, length: { to: 'hips', k: 1.12 } },
  hoodie: { anchor: 'shoulders', span: 0.52, lineY: 0.34, length: { to: 'hips', k: 1.1 } },
  jacket: { anchor: 'shoulders', span: 0.52, lineY: 0.1, length: { to: 'hips', k: 1.15 } },
  dress: { anchor: 'shoulders', span: 0.56, lineY: 0.06, length: { to: 'knees', k: 1.05 } },
  bottoms: { anchor: 'hips', span: 0.6, lineY: 0.03, length: { to: 'ankles', k: 1.0 } },
  skirt: { anchor: 'hips', span: 0.6, lineY: 0.03, length: { to: 'knees', k: 1.1 } },
  bag: { anchor: 'bag' },
};

/** Which fitting profile a product uses, or null if it can't be tried on. */
export function profileFor(product) {
  const category = (product.category || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  if (category === 'hoodies' || name.includes('hoodie')) return PROFILES.hoodie;
  if (category === 'outerwear') return PROFILES.jacket;
  if (category === 'dresses') return PROFILES.dress;
  if (category === 'skirts') return PROFILES.skirt;
  if (category === 'bottoms') return PROFILES.bottoms;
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
  if (!p) return { x: 0, y: 0, v: 0 };
  return { x: (mirror ? 1 - p.x : p.x) * W, y: p.y * H, v: p.visibility ?? 1 };
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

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

/** Body measurement (px) from the anchor line down to the line the hem aims for. */
function lengthTarget(lm, W, H, mirror, profile, shoulders, hips, waistY) {
  if (!profile.length) return null;
  const P = (i) => point(lm, i, W, H, mirror);
  if (profile.length.to === 'hips') {
    if (hips.visible < 0.5) return null;
    return dist(shoulders.mid, hips.mid) * profile.length.k;
  }
  const knees = pair(P(L_KNEE), P(R_KNEE));
  if (profile.length.to === 'knees') {
    if (knees.visible < 0.5) return null;
    const from = profile.anchor === 'hips' ? { x: hips.mid.x, y: waistY } : shoulders.mid;
    return dist(from, knees.mid) * profile.length.k;
  }
  // ankles: fall back to knees x 2 when the feet are out of shot
  const ankles = pair(P(L_ANKLE), P(R_ANKLE));
  const from = { x: hips.mid.x, y: waistY };
  if (ankles.visible >= 0.5) return dist(from, ankles.mid) * profile.length.k;
  if (knees.visible >= 0.5) return dist(from, knees.mid) * 2 * profile.length.k;
  return null;
}

/**
 * Returns { x, y, w, stretch, angle, ax, ay, ref } describing the garment
 * placement: draw the image with width w and height w * aspect * stretch,
 * rotated by angle, so that the image point (ax * w, ay * h) lands on (x, y).
 * `ref` is a body measurement (px) that user offsets are expressed in.
 * Returns null when the body isn't visible.
 */
export function computeFit(landmarks, profile, W, H, mirror, aspect = 1.2) {
  if (!landmarks || !profile) return null;
  const P = (i) => point(landmarks, i, W, H, mirror);
  const shoulders = pair(P(L_SHOULDER), P(R_SHOULDER));
  const hips = pair(P(L_HIP), P(R_HIP));

  // how much the photo may stretch to match this body: subtle, never cartoonish
  const stretchFor = (w, anchorY, target) => {
    if (!target) return 1;
    const naturalBelow = w * aspect * (1 - anchorY);
    const raw = target / naturalBelow;
    const clamped = Math.min(1.22, Math.max(0.85, raw));
    return 1 + (clamped - 1) * 0.75;
  };

  if (profile.anchor === 'hips') {
    if (hips.visible < 0.4 || hips.width < 8) return null;
    // the waistband sits a little above the hip joints
    const torso = dist(shoulders.mid, hips.mid) || hips.width * 2;
    const waistY = hips.mid.y - torso * 0.12;
    const w = hips.width / profile.span;
    return {
      x: hips.mid.x,
      y: waistY,
      w,
      stretch: stretchFor(w, profile.lineY, lengthTarget(landmarks, W, H, mirror, profile, shoulders, hips, waistY)),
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
      stretch: 1,
      angle: 0,
      ax: 0.42,
      ay: 0.02,
      ref: shoulders.width,
    };
  }

  const w = shoulders.width / profile.span;
  return {
    x: shoulders.mid.x,
    y: shoulders.mid.y,
    w,
    stretch: stretchFor(w, profile.lineY, lengthTarget(landmarks, W, H, mirror, profile, shoulders, hips, 0)),
    angle: shoulders.angle,
    ax: 0.5,
    ay: profile.lineY,
    ref: shoulders.width,
  };
}

/* ---------- One Euro filter: steady when still, quick when moving ---------- */

function lowPass(prev, next, alpha) {
  return prev + alpha * (next - prev);
}

function alphaFor(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

class OneEuro {
  constructor(minCutoff = 1.1, beta = 0.015, dCutoff = 1) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.x = null;
    this.dx = 0;
    this.t = null;
  }

  filter(value, t) {
    if (this.x === null) {
      this.x = value;
      this.t = t;
      return value;
    }
    const dt = Math.max(1e-3, (t - this.t) / 1000);
    this.t = t;
    const rawDx = (value - this.x) / dt;
    this.dx = lowPass(this.dx, rawDx, alphaFor(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x = lowPass(this.x, value, alphaFor(cutoff, dt));
    return this.x;
  }
}

/**
 * Smooths each placement value with its own One Euro filter. Size-related
 * values are scaled so the same settings behave alike on any camera.
 */
export function createFitSmoother() {
  const keys = ['x', 'y', 'w', 'stretch', 'angle', 'ref'];
  let filters = null;
  return {
    reset() {
      filters = null;
    },
    smooth(fit, t) {
      if (!fit) return null;
      if (!filters) filters = Object.fromEntries(keys.map((k) => [k, new OneEuro(k === 'angle' ? 1.5 : 1.1, k === 'angle' ? 0.3 : 0.012)]));
      const out = { ...fit };
      for (const k of keys) out[k] = filters[k].filter(fit[k], t);
      return out;
    },
  };
}

/** Old simple smoothing, kept for photo mode re-renders (no time axis). */
export function smoothFit(prev, next, amount = 0.35) {
  if (!prev) return next;
  if (!next) return prev;
  const mix = (a, b) => a + (b - a) * amount;
  return {
    ...next,
    x: mix(prev.x, next.x),
    y: mix(prev.y, next.y),
    w: mix(prev.w, next.w),
    stretch: mix(prev.stretch ?? 1, next.stretch ?? 1),
    angle: mix(prev.angle, next.angle),
    ref: mix(prev.ref, next.ref),
  };
}

/* ---------- lighting ---------- */

const probe = typeof document !== 'undefined' ? document.createElement('canvas') : null;

/**
 * Average brightness (0..1) of the wearer's torso area in the scene, used to
 * dim or lift the studio-lit garment photo so it sits in the room's light.
 */
export function sceneBrightness(sourceCanvas, fit) {
  if (!probe || !fit) return null;
  try {
    const size = 16;
    probe.width = size;
    probe.height = size;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    const r = fit.ref * 0.7;
    const sx = Math.max(0, fit.x - r);
    const sy = Math.max(0, fit.y);
    const sw = Math.min(sourceCanvas.width - sx, r * 2);
    const sh = Math.min(sourceCanvas.height - sy, r * 1.6);
    if (sw <= 2 || sh <= 2) return null;
    pctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, size, size);
    const { data } = pctx.getImageData(0, 0, size, size);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    return sum / (data.length / 4) / 255;
  } catch {
    return null;
  }
}

/** Scene brightness -> a gentle brightness filter for the garment. */
export function lightFactor(brightness) {
  if (brightness == null) return 1;
  return Math.min(1.08, Math.max(0.72, 0.62 + brightness * 0.9));
}

/* ---------- drawing ---------- */

/**
 * Draws the garment onto a 2D canvas context using a placement + user tweaks.
 * `light` is a brightness multiplier from lightFactor().
 */
export function drawGarment(ctx, img, fit, { scale = 1, dx = 0, dy = 0 } = {}, light = 1) {
  if (!img || !fit) return;
  const w = fit.w * scale;
  const h = w * (img.naturalHeight / img.naturalWidth) * (fit.stretch ?? 1);
  ctx.save();
  ctx.translate(fit.x + dx * fit.ref, fit.y + dy * fit.ref);
  ctx.rotate(fit.angle);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  if (light !== 1 && 'filter' in ctx) ctx.filter = `brightness(${light.toFixed(3)})`;
  ctx.drawImage(img, -fit.ax * w, -fit.ay * h, w, h);
  ctx.restore();
}

/**
 * Forearms and hands that cross in front of the body: redraws those parts of
 * the original picture over the garment, so a hand on the hip or arms folded
 * read naturally instead of disappearing behind the clothes.
 * `paintSource(ctx)` must draw the original frame/photo exactly as the
 * background was drawn.
 */
export function drawForearmsOnTop(ctx, landmarks, W, H, mirror, fit, paintSource) {
  if (!landmarks || !fit) return;
  const P = (i) => point(landmarks, i, W, H, mirror);
  const thickness = fit.ref * 0.2;
  const limbs = [
    [P(L_ELBOW), P(L_WRIST), P(L_INDEX)],
    [P(R_ELBOW), P(R_WRIST), P(R_INDEX)],
  ];
  let any = false;
  ctx.save();
  ctx.beginPath();
  for (const [elbow, wrist, index] of limbs) {
    if (elbow.v < 0.6 || wrist.v < 0.6) continue;
    // only when the forearm actually comes across the front of the torso
    const insideX = Math.abs(wrist.x - fit.x) < fit.ref * 0.9;
    const belowShoulders = wrist.y > fit.y - fit.ref * 0.1;
    if (!insideX || !belowShoulders) continue;
    any = true;
    capsule(ctx, elbow, wrist, thickness);
    capsule(ctx, wrist, index.v > 0.4 ? index : wrist, thickness * 1.25);
  }
  if (any) {
    ctx.clip();
    paintSource(ctx);
  }
  ctx.restore();
}

function capsule(ctx, a, b, r) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = Math.cos(ang + Math.PI / 2) * r;
  const ny = Math.sin(ang + Math.PI / 2) * r;
  ctx.moveTo(a.x + nx, a.y + ny);
  ctx.lineTo(b.x + nx, b.y + ny);
  ctx.arc(b.x, b.y, r, ang + Math.PI / 2, ang - Math.PI / 2, true);
  ctx.lineTo(a.x - nx, a.y - ny);
  ctx.arc(a.x, a.y, r, ang - Math.PI / 2, ang + Math.PI / 2, true);
  ctx.closePath();
}
