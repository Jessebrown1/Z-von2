import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import BrandLogo from '../BrandLogo/BrandLogo';
import AuthSwitchLink from './AuthSwitchLink';
import './AuthLayout.css';

const SWITCH_PATHS = ['/login', '/signup'];

// Sign in and Join are separate routes, so switching remounts this layout.
// Track the one on screen (the old one is still mounted while the new one
// first renders) so a switch only slides the form across (AuthSwitchLink +
// the view-transition rules in AuthLayout.css) instead of replaying the intro.
let shown = { path: null, mounted: false, at: 0 };

// A tailor's order number for the slip: today's date, e.g. "N° 1212·JB".
function orderNumber() {
  const d = new Date();
  return `N° ${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}·JB`;
}

/**
 * "Atelier" sign in: a cream order slip on a dark twill background, like a
 * tailor's fitting card. A stub on one side carries the wax seal (the JB
 * monogram), the order number and the house line; a perforation separates it
 * from the form. Sign In / Join are folder tabs on top of the slip, and
 * switching slides the form across.
 */
export default function AuthLayout({ eyebrow, title, children }) {
  const rootRef = useRef(null);
  const { pathname } = useLocation();
  const showTabs = SWITCH_PATHS.includes(pathname);
  const forward = pathname === '/signup';

  const isSwitchRef = useRef(null);
  if (isSwitchRef.current === null) {
    isSwitchRef.current =
      SWITCH_PATHS.includes(pathname) &&
      SWITCH_PATHS.includes(shown.path) &&
      shown.path !== pathname &&
      (shown.mounted || Date.now() - shown.at < 1500);
  }

  useLayoutEffect(() => {
    shown = { path: pathname, mounted: true, at: Date.now() };
    return () => {
      if (shown.path === pathname) shown = { path: pathname, mounted: false, at: Date.now() };
    };
  }, [pathname]);

  useGsapContext(
    () => {
      if (isSwitchRef.current) {
        // the View Transition slides the form; slide it here only where there's none
        if (!document.startViewTransition) {
          gsap.from('.auth-card', { x: forward ? 48 : -48, opacity: 0, duration: 0.5, ease: 'power3.out' });
        }
        return;
      }

      gsap.set('.auth-slip', { opacity: 0, y: 60, rotate: -3 });
      gsap.set('.auth-seal', { opacity: 0, scale: 1.8, rotate: -25 });
      gsap.set('.auth-stub > :not(.auth-seal), .auth-card > *', { opacity: 0, y: 10 });
      gsap.set('.auth-tabs', { opacity: 0, y: 14 });

      gsap
        .timeline({ delay: 0.1 })
        .to('.auth-slip', { opacity: 1, y: 0, rotate: 0, duration: 1, ease: 'power3.out', clearProps: 'transform' })
        .to('.auth-tabs', { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, '-=0.5')
        // the seal is pressed down onto the paper
        .to('.auth-seal', { opacity: 1, scale: 1, rotate: -8, duration: 0.45, ease: 'back.out(2.2)' }, '-=0.35')
        .to('.auth-stub > :not(.auth-seal)', { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }, '-=0.2')
        .to('.auth-card > *', { opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power2.out' }, '-=0.5');
    },
    [],
    rootRef
  );

  return (
    <div className="auth-page" ref={rootRef}>
      <div className="auth-slip-wrap">
        {showTabs && (
          <nav className="auth-tabs" aria-label="Sign in or create an account">
            <AuthSwitchLink to="/login" className="auth-tab">
              Sign In
            </AuthSwitchLink>
            <AuthSwitchLink to="/signup" className="auth-tab">
              Join
            </AuthSwitchLink>
          </nav>
        )}

        <div className="auth-slip">
          <aside className="auth-stub">
            <p className="auth-stub-label">Jesse Brown · Atelier</p>
            <div className="auth-seal" aria-hidden="true">
              <span className="auth-seal-mark" />
            </div>
            <p className="auth-stub-no">{orderNumber()}</p>
            <BrandLogo className="auth-stub-sig" label="Jesse Brown" />
            <p className="auth-stub-line">Crafted for the fearless.</p>
          </aside>

          <span className="auth-perf" aria-hidden="true" />

          <section className="auth-card" aria-labelledby="auth-title">
            <p className="auth-eyebrow">{eyebrow}</p>
            <h2 className="serif" id="auth-title">
              {title}
            </h2>
            {children}
          </section>
        </div>
      </div>
    </div>
  );
}
