import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { CartDrawer } from '../Cart';
import ThemeToggle from '../ThemeToggle';
import AccountMenu from './AccountMenu';
import InstallApp from '../InstallApp/InstallApp';
import NotificationBell from '../Notifications/NotificationBell';
import { useScrollLock } from '../../hooks/animationHooks';
import './Navbar.css';
import BrandLogo from '../BrandLogo/BrandLogo';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/collection', label: 'Collection' },
  { to: '/mood', label: 'Shop By Mood' },
  { to: '/limited-edition', label: 'Limited Edition' },
];

/** Active-state check that understands the ?for=women link. */
function isLinkActive(link, location) {
  const [path, query] = link.to.split('?');
  if (path === '/') return location.pathname === '/';
  if (!location.pathname.startsWith(path)) return false;
  const current = new URLSearchParams(location.search).get('for');
  const wanted = query ? new URLSearchParams(query).get('for') : null;
  return !wanted || current === wanted;
}

export default function Navbar() {
  const location = useLocation();
  const { itemCount } = useCart();
  const { isAuthenticated, user, logout } = useAuth();
  const isAdmin = isAuthenticated && user?.role === 'admin';
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOnLight, setIsOnLight] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 40);
      // Sections marked data-nav-light (e.g. the light New Arrivals rail)
      // flip the bar to dark text while it sits over them.
      const navY = 40;
      const onLight = [...document.querySelectorAll('[data-nav-light]')].some((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= navY && r.bottom >= navY;
      });
      setIsOnLight(onLight);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useScrollLock(isMenuOpen);

  useEffect(() => {
    document.body.classList.toggle('nav-menu-open', isMenuOpen);
    return () => document.body.classList.remove('nav-menu-open');
  }, [isMenuOpen]);

  return (
    <>
      <header className={`navbar ${isScrolled ? 'is-scrolled' : ''} ${isOnLight ? 'is-on-light' : ''}`}>
        <NavLink to="/" className="navbar-mark" onClick={() => setIsMenuOpen(false)} aria-label="Jesse Brown home">
          <BrandLogo decorative />
        </NavLink>

        <nav className="navbar-links navbar-links--desktop" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`navbar-link ${isLinkActive(link, location) ? 'is-active' : ''}`}
              aria-current={isLinkActive(link, location) ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="navbar-actions">
          <ThemeToggle className="navbar-theme-toggle" />
          {isAuthenticated && !isAdmin && <NotificationBell />}
          <AccountMenu />

          {!isAdmin && (
            <button
              type="button"
              className="navbar-cart-btn"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open cart, ${itemCount} items`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M7.5 10a4.5 4.5 0 0 1 9 0" />
                <path d="M4 10h16l-1.6 9.2a1.5 1.5 0 0 1-1.48 1.3H7.08a1.5 1.5 0 0 1-1.48-1.3L4 10z" />
                <path d="M9 13v5M12 13v5M15 13v5" />
              </svg>
              {itemCount > 0 && (
                <span className="navbar-cart-count" key={itemCount}>
                  {itemCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            className={`navbar-burger ${isMenuOpen ? 'is-open' : ''}`}
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div className={`navbar-mobile-menu ${isMenuOpen ? 'is-open' : ''}`}>
        {NAV_LINKS.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className={isLinkActive(link, location) ? 'active' : undefined}
            onClick={() => setIsMenuOpen(false)}
          >
            {link.label}
          </Link>
        ))}
        {isAuthenticated ? (
          <>
            <p className="navbar-mobile-account-name">
              {user.firstName} {user.lastName}
            </p>
            {isAdmin ? (
              <NavLink to="/admin" className="navbar-mobile-admin-link" onClick={() => setIsMenuOpen(false)}>
                Admin Dashboard
              </NavLink>
            ) : (
              <>
                <NavLink to="/account/orders" onClick={() => setIsMenuOpen(false)}>
                  Order History
                </NavLink>
                <NavLink to="/account/wishlist" onClick={() => setIsMenuOpen(false)}>
                  Wishlist
                </NavLink>
                <NavLink to="/account/style-dna" onClick={() => setIsMenuOpen(false)}>
                  Your DNA
                </NavLink>
              </>
            )}
            <button
              type="button"
              className="navbar-mobile-logout"
              onClick={() => {
                setIsMenuOpen(false);
                logout();
              }}
            >
              Log Out
            </button>
          </>
        ) : (
          <NavLink to="/login" onClick={() => setIsMenuOpen(false)}>
            Login
          </NavLink>
        )}
        <InstallApp className="navbar-mobile-install" label="Install the app" onDone={() => setIsMenuOpen(false)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="2.5" width="12" height="19" rx="3" />
            <path d="M12 7.5v7M9 11.5l3 3 3-3" />
          </svg>
        </InstallApp>
        <ThemeToggle className="navbar-mobile-theme-toggle" />
      </div>

      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
