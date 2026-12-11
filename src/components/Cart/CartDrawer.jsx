import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useScrollLock } from '../../hooks/animationHooks';
import { useCart } from '../../context/CartContext';
import { formatPrice } from '../../utils/helpers';
import { CountUp } from '../UI/CountUp';
import CartLineItem from './CartLineItem';
import { cartCount, TrustRow } from './cartShared';
import './CartDrawer.css';

export default function CartDrawer({ isOpen, onClose }) {
  const { items, subtotal, updateQuantity, removeItem } = useCart();
  const [openCount, setOpenCount] = useState(0);
  const closeRef = useRef(null);
  const count = cartCount(items);

  useEffect(() => {
    if (!isOpen) return undefined;
    // re-key the list so the pieces stagger in every time the bag opens
    setOpenCount((n) => n + 1);
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useScrollLock(isOpen);

  return (
    <div className={`cart-drawer-root ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen} inert={!isOpen}>
      <div className="cart-drawer-backdrop" onClick={onClose} />

      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Your bag">
        <header className="cart-drawer-header">
          <div>
            <p className="cart-drawer-eyebrow">Jesse Brown</p>
            <h2>
              Your bag
              {count > 0 && (
                <span className="cart-drawer-count" key={count}>
                  {count}
                </span>
              )}
            </h2>
          </div>
          <button type="button" className="cart-drawer-close" onClick={onClose} aria-label="Close bag" ref={closeRef}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        <div className="cart-drawer-body" data-lenis-prevent key={openCount}>
          {items.length === 0 ? (
            <div className="cart-empty cart-empty--drawer">
              <span className="cart-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 48 48">
                  <path d="M12 17h24l-2 22H14z" />
                  <path d="M18 17a6 6 0 0 1 12 0" />
                </svg>
              </span>
              <p className="serif">Your bag is empty</p>
              <span>Heavyweight pieces, made to be worn.</span>
              <Link to="/collection" className="cart-cta" onClick={onClose}>
                Shop the collection
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
          ) : (
            items.map((item, i) => (
              <CartLineItem
                key={item.key}
                item={item}
                index={i}
                compact
                onUpdateQuantity={updateQuantity}
                onRemove={removeItem}
              />
            ))
          )}
        </div>

        {items.length > 0 && (
          <footer className="cart-drawer-footer">
            <div className="cart-drawer-subtotal">
              <span>Subtotal</span>
              <strong>
                <CountUp value={subtotal} format={(v) => formatPrice(v)} duration={600} />
              </strong>
            </div>
            <p className="cart-drawer-note">Delivery fee is confirmed with you after you order.</p>
            <Link to="/checkout" className="cart-cta cart-cta--full" onClick={onClose}>
              Checkout
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
            <Link to="/cart" className="cart-drawer-view" onClick={onClose}>
              View full bag
            </Link>
            <TrustRow compact />
          </footer>
        )}
      </aside>
    </div>
  );
}
