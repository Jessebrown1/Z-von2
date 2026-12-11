import { useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import BrandLogo from '../BrandLogo/BrandLogo';
import './AuthLayout.css';

/**
 * Shared shell for sign in, sign up and the password pages.
 *
 * The campaign photo fills the whole screen; a giant outlined JESSE BROWN
 * runs up its edge, and the form sits in a gold-cornered "members' card".
 * On desktop the card floats on the right over the photo; on phones the photo
 * becomes the top of the screen and the card rises over it as a bottom sheet.
 */
export default function AuthLayout({ eyebrow, title, children }) {
  const rootRef = useRef(null);
  const { pathname, state } = useLocation();
  const showSwitch = pathname === '/login' || pathname === '/signup';

  useGsapContext(
    () => {
      gsap.set('.auth-card', { opacity: 0, y: 40 });
      gsap.set('.auth-card-inner > *', { opacity: 0, y: 14 });
      gsap.set('.auth-giant', { opacity: 0, x: -30 });
      gsap.set('.auth-copy > *', { opacity: 0, y: 18 });
      gsap.set('.auth-corner', { scale: 0 });

      gsap
        .timeline({ delay: 0.1 })
        .to('.auth-giant', { opacity: 1, x: 0, duration: 1.4, ease: 'power3.out' })
        .to('.auth-copy > *', { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', stagger: 0.1 }, '-=1.1')
        .to('.auth-card', { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' }, '-=0.9')
        .to('.auth-corner', { scale: 1, duration: 0.6, ease: 'back.out(2)', stagger: 0.05 }, '-=0.6')
        .to('.auth-card-inner > *', { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.06 }, '-=0.6');
    },
    [],
    rootRef
  );

  return (
    <div className="auth-page" ref={rootRef}>
      <div className="auth-stage" aria-hidden="true">
        <picture className="auth-photo">
          <source
            type="image/webp"
            srcSet="/brand/her-640.webp 640w, /brand/her-1080.webp 1080w, /brand/her-1200.webp 1200w"
            sizes="100vw"
          />
          <img src="/brand/her-1080.jpg" alt="" decoding="async" fetchpriority="high" />
        </picture>
        <span className="auth-shade" />
        <span className="auth-grain" />
        <span className="auth-giant">JESSE BROWN</span>
      </div>

      <div className="auth-copy">
        <p className="auth-copy-kicker">Members' entrance</p>
        <p className="auth-copy-line">Crafted for the fearless.</p>
      </div>

      <section className="auth-card" aria-labelledby="auth-title">
        <span className="auth-corner auth-corner--tl" aria-hidden="true" />
        <span className="auth-corner auth-corner--tr" aria-hidden="true" />
        <span className="auth-corner auth-corner--bl" aria-hidden="true" />
        <span className="auth-corner auth-corner--br" aria-hidden="true" />
        <span className="auth-handle" aria-hidden="true" />

        <div className="auth-card-inner">
          <div className="auth-card-top">
            <BrandLogo variant="gold" className="auth-card-logo" />
            <span className="auth-card-no">N° 01</span>
          </div>

          {showSwitch && (
            <nav className="auth-switcher" aria-label="Sign in or create an account">
              <NavLink to="/login" replace state={state} className="auth-switcher-tab">
                Sign In
              </NavLink>
              <NavLink to="/signup" replace state={state} className="auth-switcher-tab">
                Join
              </NavLink>
              <span className={`auth-switcher-pill ${pathname === '/signup' ? 'is-right' : ''}`} aria-hidden="true" />
            </nav>
          )}

          <header className="auth-card-head">
            <p className="eyebrow">{eyebrow}</p>
            <h2 className="serif" id="auth-title">
              {title}
            </h2>
          </header>

          <div className="auth-card-body">{children}</div>
        </div>
      </section>
    </div>
  );
}
