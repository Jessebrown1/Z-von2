import { useEffect, useState } from 'react';

/*
  Installable app support for both the shop and the admin.
  - The shop installs as "Jesse Brown" (manifest.webmanifest).
  - /admin installs as its own app, "Jesse Brown Admin" (admin.webmanifest),
    with its own icon, so the owner gets a separate dashboard app.
  The <head> tags live in index.html; this swaps them by route.
*/

/*
  Shoppers can pick their home-screen icon before installing:
  "dark" (white signature on black, default) or "light" (black on ivory).
  The choice swaps the shop manifest and the iPhone icon.
*/
export const ICON_OPTIONS = [
  {
    id: 'dark',
    label: 'Dark',
    preview: '/icons/jb-192.png',
    manifest: '/manifest.webmanifest',
    appleIcon: '/icons/jb-apple-touch.png',
  },
  {
    id: 'light',
    label: 'Light',
    preview: '/icons/jb-light-192.png',
    manifest: '/manifest-light.webmanifest',
    appleIcon: '/icons/jb-light-apple-touch.png',
  },
]
const ICON_KEY = 'zevon_app_icon';

export function getIconChoice() {
  try {
    // old ZÉVON choices ('signature' / 'classic') fall back to the default
    const id = localStorage.getItem(ICON_KEY);
    return ICON_OPTIONS.find((o) => o.id === id) || ICON_OPTIONS[0];
  } catch {
    return ICON_OPTIONS[0];
  }
}

export function setIconChoice(id) {
  try {
    localStorage.setItem(ICON_KEY, id);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  syncAppManifest(window.location.pathname);
}

const ADMIN_APP = {
  manifest: '/admin.webmanifest',
  appleIcon: '/icons/jb-admin-apple-touch.png',
  title: 'Jesse Brown Admin',
  theme: '#0b0b0a',
};

export function syncAppManifest(pathname) {
  const icon = getIconChoice();
  const app = pathname.startsWith('/admin')
    ? ADMIN_APP
    : { manifest: icon.manifest, appleIcon: icon.appleIcon, title: 'Jesse Brown', theme: '#0a0a0a' };
  const set = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value);
  };
  set('#app-manifest', 'href', app.manifest);
  set('#app-apple-icon', 'href', app.appleIcon);
  set('#app-title', 'content', app.title);
  set('meta[name="theme-color"]', 'content', app.theme);
}

/** Opens the install sheet (icon choice, then the browser's install). */
export function openInstallSheet() {
  window.dispatchEvent(new CustomEvent('zevon:install'));
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline support is a bonus; the site works without it */
    });
  });
}

// beforeinstallprompt can fire before React mounts, so catch it at import time.
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** How to install when the browser hasn't offered its own prompt. */
function manualSteps() {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  if (isIOS()) return { kind: 'ios', text: null };
  if (/android/i.test(ua)) return { kind: 'menu', text: 'Open the browser menu (⋮) and tap Install app or Add to Home screen.' };
  if (/firefox/i.test(ua)) return { kind: 'other', text: 'Open this site in Chrome, Edge or Safari to install it as an app.' };
  if (/safari/i.test(ua) && !/chrome|chromium|edg/i.test(ua)) {
    return { kind: 'menu', text: 'In Safari choose File, then Add to Dock.' };
  }
  return { kind: 'menu', text: 'Click the install icon at the right of the address bar, or open the browser menu (⋮) and choose Install Jesse Brown.' };
}

/**
 * { canInstall, needsIOSSteps, steps, installed, install }
 * canInstall: the browser offered an install prompt (Chrome, Edge, Android)
 * needsIOSSteps: iPhone/iPad Safari, which only installs via Share > Add to Home Screen
 * steps: written instructions for every other browser
 * installed: already running as the installed app (show nothing)
 */
export function useInstallPrompt() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  const standalone = isStandalone();
  const manual = manualSteps();
  return {
    installed: standalone,
    canInstall: !standalone && Boolean(deferredPrompt),
    needsIOSSteps: !standalone && !deferredPrompt && manual?.kind === 'ios',
    steps: !standalone && !deferredPrompt && manual?.kind !== 'ios' ? manual?.text : null,
    install: async () => {
      if (!deferredPrompt) return false;
      const prompt = deferredPrompt;
      deferredPrompt = null;
      prompt.prompt();
      const { outcome } = await prompt.userChoice;
      notify();
      return outcome === 'accepted';
    },
  };
}
