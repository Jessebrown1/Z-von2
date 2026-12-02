import { useState } from 'react';
import { formatPrice, cutoutImage } from '../../utils/helpers';
import { CountUp } from '../UI/CountUp';
import './OrderSummary.css';

// Same rule as server/src/routes/payments.js (the authority on what's
// charged): you pay for the pieces now; the delivery fee depends on where
// you are and is agreed with you after the order. No tax is added.
export function calculateTotals(subtotal) {
  return { total: subtotal };
}

const money = (v) => formatPrice(v);

/**
 * Glass summary card beside the checkout form. On phones it starts folded
 * into a single "Show order summary · total" bar, like most good checkouts.
 */
export default function OrderSummary({ items, subtotal }) {
  const { total } = calculateTotals(subtotal);
  const [open, setOpen] = useState(false);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <aside className={`order-summary ${open ? 'is-open' : ''}`}>
      <button type="button" className="order-summary-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 7h12l-1 13H7z" />
            <path d="M9 7a3 3 0 0 1 6 0" />
          </svg>
          {open ? 'Hide' : 'Show'} order summary
          <svg viewBox="0 0 24 24" aria-hidden="true" className="order-summary-chev">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
        <strong>{money(total)}</strong>
      </button>

      <div className="order-summary-body">
        <div className="order-summary-inner">
          <h2 className="serif">
            Order summary <span>{count} {count === 1 ? 'piece' : 'pieces'}</span>
          </h2>

          <ul className="order-summary-items" data-lenis-prevent>
            {items.map((item, i) => {
              const image = item.image?.includes('res.cloudinary.com') ? cutoutImage(item.image, 200) : item.image;
              return (
                <li key={item.key} style={{ '--i': i }}>
                  <div className="order-summary-thumb">
                    {image && <img src={image} loading="lazy" decoding="async" alt="" />}
                    <span>{item.quantity}</span>
                  </div>
                  <div className="order-summary-item-info">
                    <p>{item.name}</p>
                    <p>{[item.color, item.size && (/one/i.test(item.size) ? 'One size' : `Size ${item.size}`)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <p className="order-summary-item-price">{formatPrice(item.price * item.quantity, item.currency)}</p>
                </li>
              );
            })}
          </ul>

          <dl className="order-summary-totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{money(subtotal)}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd className="is-note">Confirmed after you order</dd>
            </div>
            <div className="order-summary-total">
              <dt>Total</dt>
              <dd>
                <CountUp value={total} format={money} duration={800} />
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </aside>
  );
}
