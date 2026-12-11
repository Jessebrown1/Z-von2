import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../ThemeToggle';
import InstallApp from '../InstallApp/InstallApp';
import { useScrollLock } from '../../hooks/animationHooks';
import './AdminNavbar.css';
import BrandLogo from '../BrandLogo/BrandLogo';

const ICONS = {
  overview: (
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  ),
  orders: (
    <>
      <path d="M6 7h12l-1 13H7z" />
      <path d="M9 7a3 3 0 0 1 6 0" />
    </>
  ),
  products: (
    <path d="M8 4 4 6.5 2.5 11l3 1.2V20h13v-7.8l3-1.2L20 6.5 16 4a4 4 0 0 1-8 0Z" />
  ),
};

const ADMIN_TABS = [
  { id: 'overview', label: 'Dashboard' },
  { id: 'orders', label: 'Orders' },
  { id: 'products', label: 'Products' },
];

const TabIcon = ({ id }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="admin-navbar-icon">
    {ICONS[id]}
  </svg>
);

/**
 * Dedicated top nav for /admin — deliberately doesn't share the storefront
 * Navbar (no Home/Collection/Shop By Mood/Limited Edition), so the admin
 * area reads as its own focused tool rather than a page bolted onto the
 * customer site. Section switching (Overview/Orders/Products) lives here
 * instead of a secondary tab row.
 */
export default function AdminNavbar({ tab, onTabChange }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useScrollLock(isMenuOpen);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) setIsAccountOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase();

  const handleLogout = async () => {
    setIsAccountOpen(false);
    setIsMenuOpen(false);
    await logout();
    navigate('/');
  };

  const selectTab = (id) => {
    onTabChange(id);
    setIsMenuOpen(false);
  };

  const handleTabKeyDown = (e) => {
    const index = ADMIN_TABS.findIndex((t) => t.id === tab);
    if (index === -1) return;
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % ADMIN_TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = ADMIN_TABS[nextIndex];
    selectTab(nextTab.id);
    document.getElementById(`admin-tab-${nextTab.id}`)?.focus();
  };

  return (
    <>
      <header className="admin-navbar">
        <Link to="/" className="admin-navbar-mark" aria-label="Jesse Brown store">
          <span className="admin-navbar-logo" aria-hidden="true">
            <img src="/brand/jb-monogram-128.png" alt="" width="30" height="27" />
          </span>
          <BrandLogo decorative className="admin-navbar-wordmark" />
        </Link>

        <nav
          className="admin-navbar-links admin-navbar-links--desktop"
          role="tablist"
          aria-label="Admin sections"
          onKeyDown={handleTabKeyDown}
        >
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              id={`admin-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`admin-tabpanel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className={`admin-navbar-link ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => selectTab(t.id)}
            >
              <TabIcon id={t.id} />
              {t.label}
            </button>
          ))}
        </nav>

        <div className="admin-navbar-actions">
          <ThemeToggle className="admin-theme-toggle" />

          <div className="admin-navbar-account" ref={accountRef}>
            <button
              type="button"
              className="admin-navbar-account-btn"
              onClick={() => setIsAccountOpen((open) => !open)}
              aria-haspopup="true"
              aria-expanded={isAccountOpen}
              aria-label="Account menu"
            >
              <span className="admin-navbar-avatar">{initials}</span>
            </button>

            <div className={`admin-navbar-dropdown glass ${isAccountOpen ? 'is-open' : ''}`}>
              <Link to="/" onClick={() => setIsAccountOpen(false)}>
                View Site
              </Link>
              <InstallApp label="Install admin app" chooseIcon={false} onDone={() => setIsAccountOpen(false)} />
              <button type="button" onClick={handleLogout}>
                Log Out
              </button>
            </div>
          </div>

          <Link to="/" className="admin-navbar-cta">
            View store
          </Link>

          <button
            type="button"
            className={`admin-navbar-burger ${isMenuOpen ? 'is-open' : ''}`}
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      {/* phones and the installed app: thumb-reach tabs along the bottom */}
      <nav className="admin-tabbar" aria-label="Admin sections">
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`admin-tabbar-btn ${tab === t.id ? 'is-active' : ''}`}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => selectTab(t.id)}
          >
            <TabIcon id={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <div className={`admin-navbar-mobile-menu ${isMenuOpen ? 'is-open' : ''}`}>
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'is-active' : ''}
            onClick={() => selectTab(t.id)}
          >
            <TabIcon id={t.id} />
            {t.label}
          </button>
        ))}
        <Link to="/" onClick={() => setIsMenuOpen(false)}>
          View Site
        </Link>
        <InstallApp
          className="admin-navbar-mobile-install"
          label="Install admin app"
          chooseIcon={false}
          onDone={() => setIsMenuOpen(false)}
        />
        <div className="admin-navbar-mobile-theme">
          <span>Dark / light</span>
          <ThemeToggle className="admin-theme-toggle" />
        </div>
        <button type="button" className="admin-navbar-mobile-logout" onClick={handleLogout}>
          Log Out
        </button>
      </div>
    </>
  );
}
