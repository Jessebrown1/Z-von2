import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getIconChoice, openInstallSheet, useInstallPrompt } from '../../pwa';
import {
  dismissNudge,
  markNudgeShown,
  recordProductView,
  recordVisit,
  shouldNudge,
} from './installNudgeState';

const QUIET_PATHS = ['/cart', '/checkout', '/login', '/signup', '/forgot-password', '/reset-password', '/admin'];
const SHOW_AFTER_MS = 12000;
const HIDE_AFTER_MS = 14000;

/**
 * A small, polite "Get the app" chip. It only appears for engaged visitors
 * (back on a second day, three pieces viewed, or an order placed), only on
 * devices that can install in a tap or two, after they've settled on a page
 * for a while, never on cart, checkout or sign in, at most twice ever, and
 * it slips away by itself if ignored.
 */
export default function InstallNudge() {
  const { pathname } = useLocation();
  const { installed, canInstall, needsIOSSteps } = useInstallPrompt();
  const [visible, setVisible] = useState(false);
  const hideTimer = useRef(null);

  useEffect(() => {
    recordVisit();
  }, []);

  useEffect(() => {
    const slug = pathname.match(/^\/product\/([^/]+)/)?.[1];
    if (slug) recordProductView(slug);
  }, [pathname]);

  const quiet = QUIET_PATHS.some((p) => pathname.startsWith(p));
  const installable = canInstall || needsIOSSteps;

  useEffect(() => {
    setVisible(false);
    if (installed || quiet || !installable || !shouldNudge()) return undefined;
    const t = window.setTimeout(() => {
      // never over an open menu, bag or chat
      if (document.body.classList.contains('nav-menu-open') || document.querySelector('.cart-drawer-root.is-open, .zevon-ai-panel.is-open')) return;
      markNudgeShown();
      setVisible(true);
      hideTimer.current = window.setTimeout(() => setVisible(false), HIDE_AFTER_MS);
    }, SHOW_AFTER_MS);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(hideTimer.current);
    };
  }, [pathname, installed, quiet, installable]);

  if (!visible) return null;

  return (
    <div className="install-nudge" role="status">
      <button
        type="button"
        className="install-nudge-main"
        onClick={() => {
          setVisible(false);
          openInstallSheet();
        }}
      >
        <img src={getIconChoice().preview} alt="" width="28" height="28" />
        <span>Get the Jesse Brown app</span>
      </button>
      <button
        type="button"
        className="install-nudge-close"
        aria-label="No thanks"
        onClick={() => {
          dismissNudge();
          setVisible(false);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}
