/*
  Remembers how engaged a visitor is, so the app is only suggested to
  people who clearly like the shop, at most twice, and never again once
  they've said no or installed.
*/
const KEY = 'zevon_app_nudge';
const DAY = 86400000;

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function write(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: nudges just won't be remembered */
  }
}

export function recordVisit() {
  const s = read();
  const today = new Date().toISOString().slice(0, 10);
  const days = new Set(s.days || []);
  days.add(today);
  write({ ...s, days: [...days].slice(-10) });
}

export function recordProductView(slug) {
  const s = read();
  const seen = new Set(s.products || []);
  seen.add(slug);
  write({ ...s, products: [...seen].slice(-30) });
}

export function recordOrder() {
  write({ ...read(), ordered: true });
}

export function markNudgeShown() {
  const s = read();
  write({ ...s, shown: (s.shown || 0) + 1, lastShown: Date.now() });
}

export function dismissNudge() {
  write({ ...read(), dismissedUntil: Date.now() + 60 * DAY });
}

/** They opened the install sheet themselves: stop suggesting it. */
export function markInstallHandled() {
  write({ ...read(), handled: true });
}

/** Engaged (came back on another day, looked at 3+ pieces, or ordered) and not tired of hearing about it. */
export function shouldNudge() {
  const s = read();
  if (s.handled || (s.shown || 0) >= 2) return false;
  if (s.dismissedUntil && Date.now() < s.dismissedUntil) return false;
  if (s.lastShown && Date.now() - s.lastShown < 7 * DAY) return false;
  const engaged = (s.days || []).length >= 2 || (s.products || []).length >= 3 || s.ordered;
  return Boolean(engaged);
}
