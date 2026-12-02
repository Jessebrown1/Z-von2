import { calculateTotals } from '../Checkout/OrderSummary';
import './cartShared.css';

// Colour names used in the catalog, so the cart can show a real swatch.
const SWATCHES = {
  black: '#111',
  white: '#f4f1ea',
  ivory: '#efe8d8',
  cream: '#efe6d2',
  stone: '#b9ad97',
  sand: '#d2bf9c',
  beige: '#d8c7a7',
  grey: '#8a8a8a',
  gray: '#8a8a8a',
  charcoal: '#3a3a3a',
  navy: '#1d2a44',
  blue: '#2f5d9a',
  green: '#3e5a3a',
  olive: '#6b6a3a',
  brown: '#5a3c28',
  crimson: '#8f1d2c',
  red: '#a32a2a',
  burgundy: '#5c1a24',
  gold: '#c9a961',
  pink: '#d9a3aa',
};

export function swatchFor(color = '') {
  const c = color.toLowerCase();
  const key = Object.keys(SWATCHES).find((k) => c.includes(k));
  return key ? SWATCHES[key] : 'var(--accent)';
}

export function cartCount(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export { calculateTotals };

/** Lock, truck and return icons for the trust row. */
export function TrustRow({ compact = false }) {
  const rows = [
    {
      key: 'secure',
      label: compact ? 'Secure payment' : 'Secure payment by Paystack, card or mobile money',
      icon: (
        <>
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      ),
    },
    {
      key: 'delivery',
      label: compact ? 'Delivery across Ghana' : 'Delivery across Ghana, fee confirmed after you order',
      icon: (
        <>
          <path d="M3 7h11v9H3z" />
          <path d="M14 10h4l3 3v3h-7" />
          <circle cx="7" cy="17.5" r="1.6" />
          <circle cx="17" cy="17.5" r="1.6" />
        </>
      ),
    },
    {
      key: 'returns',
      label: compact ? '14 day returns' : 'Return unworn pieces within 14 days',
      icon: (
        <>
          <path d="M4 12a8 8 0 1 0 2.3-5.6" />
          <path d="M4 4v4h4" />
        </>
      ),
    },
  ];
  return (
    <ul className={`trust-row ${compact ? 'trust-row--compact' : ''}`}>
      {rows.map((r) => (
        <li key={r.key}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {r.icon}
          </svg>
          <span>{r.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Bag, Details, Payment progress shown on the cart and checkout pages. */
export function CheckoutSteps({ current }) {
  const steps = ['Bag', 'Details', 'Payment'];
  return (
    <ol className="checkout-steps" aria-label="Checkout progress">
      {steps.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'next';
        return (
          <li key={label} className={`checkout-step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="checkout-step-dot">
              {state === 'done' ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <span className="checkout-step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
