import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice, cutoutImage } from '../../utils/helpers';
import { swatchFor } from './cartShared';
import './CartLineItem.css';

const REMOVE_MS = 320;

/**
 * One piece in the bag: cut-out photo on a soft stage, colour swatch and
 * size, a stepper whose number rolls when it changes, and a remove that
 * folds the row away instead of snapping.
 */
export default function CartLineItem({ item, onUpdateQuantity, onRemove, compact = false, index = 0 }) {
  const [removing, setRemoving] = useState(false);
  const [bump, setBump] = useState(null); // 'up' | 'down' for the number roll

  const remove = () => {
    setRemoving(true);
    window.setTimeout(() => onRemove(item.key), REMOVE_MS);
  };

  const change = (delta) => {
    if (item.quantity + delta < 1) {
      remove();
      return;
    }
    setBump(delta > 0 ? 'up' : 'down');
    onUpdateQuantity(item.key, item.quantity + delta);
  };

  const image = item.image?.includes('res.cloudinary.com') ? cutoutImage(item.image, 300) : item.image;

  return (
    <div
      className={`cart-line ${compact ? 'cart-line--compact' : ''} ${removing ? 'is-removing' : ''}`}
      style={{ '--i': Math.min(index, 10) }}
    >
      <Link to={`/product/${item.slug}`} className="cart-line-image" tabIndex={-1} aria-hidden="true">
        {image ? <img src={image} loading="lazy" decoding="async" alt="" /> : <span>Z</span>}
      </Link>

      <div className="cart-line-info">
        <div className="cart-line-top">
          <Link to={`/product/${item.slug}`} className="cart-line-name">
            {item.name}
          </Link>
          <button type="button" className="cart-line-remove" onClick={remove} aria-label={`Remove ${item.name}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <p className="cart-line-variant">
          {item.color && (
            <span className="cart-line-chip">
              <span className="cart-line-swatch" style={{ background: swatchFor(item.color) }} />
              {item.color}
            </span>
          )}
          {item.size && <span className="cart-line-chip">{/one/i.test(item.size) ? 'One size' : `Size ${item.size}`}</span>}
        </p>

        <div className="cart-line-bottom">
          <div className="cart-line-qty" role="group" aria-label={`Quantity for ${item.name}`}>
            <button type="button" onClick={() => change(-1)} aria-label={item.quantity === 1 ? `Remove ${item.name}` : 'Decrease quantity'}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 12h12" />
              </svg>
            </button>
            <span className="cart-line-qty-value" aria-live="polite">
              <span key={item.quantity} className={bump ? `roll-${bump}` : ''}>
                {item.quantity}
              </span>
            </span>
            <button type="button" onClick={() => change(1)} aria-label="Increase quantity">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 6v12M6 12h12" />
              </svg>
            </button>
          </div>

          <div className="cart-line-prices">
            {item.quantity > 1 && (
              <span className="cart-line-each">{formatPrice(item.price, item.currency)} each</span>
            )}
            <strong key={item.quantity} className="cart-line-total">
              {formatPrice(item.price * item.quantity, item.currency)}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
