// Browser-tab titles per page, so tabs, bookmarks, history and search
// results say where you are instead of the same line everywhere.
const BRAND = 'Jesse Brown';
const HOME_TITLE = 'Jesse Brown | Fearless Streetwear';

const TITLES = {
  '/': HOME_TITLE,
  '/collection': 'The Collection',
  '/limited-edition': 'Limited Edition',
  '/mood': 'Shop by Mood',
  '/cart': 'Your Bag',
  '/checkout': 'Checkout',
  '/login': 'Sign In',
  '/signup': 'Create an Account',
  '/forgot-password': 'Forgot Password',
  '/reset-password': 'Reset Password',
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms',
  '/account/orders': 'My Orders',
  '/account/certificates': 'My Certificates',
  '/account/wishlist': 'Wishlist',
  '/account/style-dna': 'Your Style DNA',
  '/admin': 'Admin',
};

export function titleFor(pathname, search = '') {
  if (pathname === '/collection') {
    const who = new URLSearchParams(search).get('for');
    if (who === 'women') return `Women | ${BRAND}`;
    if (who === 'men') return `Men | ${BRAND}`;
  }
  if (pathname.startsWith('/certificate/')) return `Certificate | ${BRAND}`;
  if (pathname.startsWith('/product/')) return null; // the product page sets its own name
  const t = TITLES[pathname];
  if (t === HOME_TITLE) return t;
  return t ? `${t} | ${BRAND}` : `Page not found | ${BRAND}`;
}

export function setPageTitle(text) {
  document.title = text ? `${text} | ${BRAND}` : HOME_TITLE;
}
