import { Link } from 'react-router-dom';
import { scrollToTop } from '../../hooks/animationHooks';
import InstallApp from '../InstallApp/InstallApp';
import './Footer.css';

const noop = (e) => e.preventDefault();

const LINK_GROUPS = [
  {
    heading: 'Shop',
    links: [
      { label: 'Collection', to: '/collection' },
      { label: 'Women', to: '/collection?for=women' },
      { label: 'Men', to: '/collection?for=men' },
      { label: 'Shop by Mood', to: '/mood' },
      { label: 'Limited Edition', to: '/limited-edition' },
      { label: 'Cart', to: '/cart' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { label: 'Sign in', to: '/login' },
      { label: 'Order history', to: '/account/orders' },
      { label: 'Wishlist', to: '/account/wishlist' },
    ],
  },
  {
    heading: 'Help',
    links: [
      { label: 'Shipping & Returns', href: '#' },
      { label: 'Size Guide', href: '#' },
      { label: 'Contact us', href: '#' },
    ],
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-top">
        <p className="footer-statement serif">
          Crafted for <em>the fearless.</em>
        </p>

        <div className="footer-social">
          <a href="#" onClick={noop} className="footer-pill" aria-label="Jesse Brown on Instagram">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="0.6" />
            </svg>
            Instagram
          </a>
          <a href="#" onClick={noop} className="footer-pill" aria-label="Jesse Brown on TikTok">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
              <path d="M14 3c.4 2.6 2.2 4.4 5 4.6" />
            </svg>
            TikTok
          </a>
          <InstallApp className="footer-pill">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="6" y="2.5" width="12" height="19" rx="3" />
              <path d="M12 7.5v7M9 11.5l3 3 3-3" />
            </svg>
          </InstallApp>
        </div>
      </div>

      <div className="footer-middle">
        <p className="footer-about">
          Premium streetwear made for every day, with heavyweight fabrics, clean cuts and considered details. Delivered
          across Ghana.
        </p>

        <nav className="footer-links" aria-label="Footer">
          {LINK_GROUPS.map((group) => (
            <div key={group.heading} className="footer-col">
              <span className="footer-heading">{group.heading}</span>
              {group.links.map((link) =>
                link.to ? (
                  <Link key={link.label} to={link.to}>
                    {link.label}
                  </Link>
                ) : (
                  <a key={link.label} href={link.href} onClick={noop}>
                    {link.label}
                  </a>
                )
              )}
            </div>
          ))}
        </nav>
      </div>

      <div className="footer-bottom">
        <span>&copy; {year} Jesse Brown. All rights reserved.</span>
        <span className="footer-legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <span className="footer-secure">Secure payments by Paystack</span>
        </span>
        <button type="button" className="footer-top-btn" onClick={() => scrollToTop(false)}>
          Back to top <span aria-hidden="true">&uarr;</span>
        </button>
      </div>
    </footer>
  );
}
