import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap, useIsMobile, useScrollLock } from '../../hooks/animationHooks';
import { useAuth } from '../../context/AuthContext';
import { useProducts } from '../../context/ProductsContext';
import { useZevonAI } from '../../context/ZevonAIContext';
import { fetchStyleDna } from '../../utils/styleDnaApi';
// The chat (and its stylist engine) only downloads the first time someone
// opens JB Stylist; the floating button itself is tiny.
const AIChat = lazy(() => import('./AIChat'));
import './ZevonAI.css';

/**
 * Global entry point — a floating trigger present on every page, expanding
 * into the JB Stylist panel. Mounted once in App.jsx, inside every provider
 * it needs (auth, products, cart). Open state lives in ZevonAIContext so
 * things like the navbar search bar can open this with a starting message.
 */
export default function ZevonAI() {
  const { isOpen, setIsOpen, pendingMessage, clearPendingMessage } = useZevonAI();
  const [styleDna, setStyleDna] = useState(null);
  const [hasOpened, setHasOpened] = useState(false);
  const { isAuthenticated } = useAuth();
  const { products, isLoading } = useProducts();
  const panelRef = useRef(null);
  const isMobile = useIsMobile();

  // On phones the panel is full screen: freeze the page behind it, and size
  // it to the *visible* viewport so the on-screen keyboard never covers the
  // message box (iOS overlays the keyboard instead of resizing the page).
  useScrollLock(isOpen && isMobile);
  useEffect(() => {
    const vv = window.visualViewport;
    const panel = panelRef.current;
    if (!isOpen || !isMobile || !vv || !panel) return undefined;
    const sync = () => {
      panel.style.setProperty('--ai-vh', `${vv.height}px`);
      panel.style.setProperty('--ai-top', `${vv.offsetTop}px`);
    };
    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      panel.style.removeProperty('--ai-vh');
      panel.style.removeProperty('--ai-top');
    };
  }, [isOpen, isMobile]);

  useEffect(() => {
    if (isOpen) setHasOpened(true);
  }, [isOpen]);

  // the style profile is only needed once the chat is actually used
  useEffect(() => {
    if (!isAuthenticated) {
      setStyleDna(null);
      return;
    }
    if (!hasOpened) return;
    fetchStyleDna()
      .then(setStyleDna)
      .catch(() => setStyleDna(null));
  }, [isAuthenticated, hasOpened]);

  useLayoutEffect(() => {
    if (!panelRef.current) return;
    if (isOpen) {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, scale: 0.92, y: 24 },
        // clearProps: no transform left behind, or position:fixed children
        // and the full-screen phone layout end up offset
        { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'expo.out', clearProps: 'transform' }
      );
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (isLoading) return null;

  return (
    <>
      <button
        type="button"
        className={`zevon-ai-trigger ${isOpen ? 'is-hidden' : ''}`}
        onClick={() => setIsOpen(true)}
        onPointerEnter={() => import('./AIChat')}
        onFocus={() => import('./AIChat')}
        aria-label="Open JB Stylist, your personal stylist"
      >
        <span className="zevon-ai-trigger-glow" aria-hidden="true" />
        <svg className="zevon-ai-trigger-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.5c.6 3.2 1.4 5.3 2.6 6.4 1.1 1.2 3.2 2 6.4 2.6-3.2.6-5.3 1.4-6.4 2.6-1.2 1.1-2 3.2-2.6 6.4-.6-3.2-1.4-5.3-2.6-6.4-1.1-1.2-3.2-2-6.4-2.6 3.2-.6 5.3-1.4 6.4-2.6 1.2-1.1 2-3.2 2.6-6.4z" />
          <path d="M19 15.5c.3 1.5.7 2.5 1.3 3.1.6.6 1.6 1 3.1 1.3-1.5.3-2.5.7-3.1 1.3-.6.6-1 1.6-1.3 3.1-.3-1.5-.7-2.5-1.3-3.1-.6-.6-1.6-1-3.1-1.3 1.5-.3 2.5-.7 3.1-1.3.6-.6 1-1.6 1.3-3.1z" />
        </svg>
      </button>

      {isOpen && <div className="zevon-ai-scrim" onClick={() => setIsOpen(false)} aria-hidden="true" />}

      <div className={`zevon-ai-panel ${isOpen ? 'is-open' : ''}`} ref={panelRef} role="dialog" aria-label="JB Stylist">
        <div className="zevon-ai-panel-header">
          <div>
            <p className="zevon-ai-eyebrow">JB Stylist</p>
            <p className="zevon-ai-subtitle">Your personal stylist</p>
          </div>
          <button type="button" className="zevon-ai-close" onClick={() => setIsOpen(false)} aria-label="Close JB Stylist">
            &times;
          </button>
        </div>

        {hasOpened && (
          <Suspense fallback={<p className="zevon-ai-loading">Getting your stylist ready…</p>}>
            <AIChat
              products={products}
              styleDna={styleDna}
              isOpen={isOpen}
              pendingMessage={pendingMessage}
              onConsumePendingMessage={clearPendingMessage}
            />
          </Suspense>
        )}
      </div>
    </>
  );
}
