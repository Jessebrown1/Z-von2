import { useEffect, useState } from 'react';

/*
  Installable app support for both the shop and the admin.
  - The shop installs as "ZÉVON" (manifest.webmanifest).
  - /admin installs as its own app, "ZÉVON Admin" (admin.webmanifest),
    with its own icon, so the owner gets a separate dashboard app.
  The <head> tags live in index.html; this swaps them by route.
*/

const APPS = {
  shop: {
    manifest: '/manifest.webmanifest',
    appleIcon: '/icons/zevon-apple-touch.png',
    title: 'ZÉVON',
    theme: '#0a0a0a',
  },
  admin: {
    manifest: '/admin.webmanifest',
    appleIcon: '/icons/admin-apple-touch.png',
    title: 'ZÉVON Admin',
    theme: '#0b0b0a',
  },
};

export function syncAppManifest(pathname) {
  const app = pathname.startsWith('/admin') ? APPS.admin : APPS.shop;
  const set = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value);
  };
  set('#app-manifest', 'href', app.manifest);
  set('#app-apple-icon', 'href', app.appleIcon);
  set('#app-title', 'content', app.title);
  set('meta[name="theme-color"]', 'content', app.theme);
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

/**
 * { canInstall, needsIOSSteps, install }
 * canInstall: the browser offered an install prompt (Chrome, Edge, Android)
 * needsIOSSteps: iPhone/iPad Safari, which only installs via Share > Add to Home Screen
 * Both are false when already running as an installed app.
 */
export function useInstallPrompt() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  const standalone = isStandalone();
  return {
    canInstall: !standalone && Boolean(deferredPrompt),
    needsIOSSteps: !standalone && !deferredPrompt && isIOS(),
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
