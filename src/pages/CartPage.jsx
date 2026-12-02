import { Link } from 'react-router-dom';
import CartLineItem from '../components/Cart/CartLineItem';
import { CheckoutSteps, TrustRow, calculateTotals, cartCount } from '../components/Cart/cartShared';
import { CountUp } from '../components/UI/CountUp';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../utils/helpers';
import './CartPage.css';

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const money = (v) => formatPrice(v);

export default function CartPage() {
  const { items, subtotal, updateQuantity, removeItem } = useCart();
  const count = cartCount(items);

  if (items.length === 0) {
    return (
      <div className="cart-page cart-page--empty">
        <div className="cart-empty">
          <span className="cart-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <path d="M12 17h24l-2 22H14z" />
              <path d="M18 17a6 6 0 0 1 12 0" />
            </svg>
          </span>
          <h1 className="serif">Your bag is empty</h1>
          <span>Nothing here yet. Find your first piece in the collection.</span>
          <Link to="/collection" className="cart-cta">
            Shop the collection
            <Arrow />
          </Link>
        </div>
      </div>
    );
  }

  const { shipping, tax, total } = calculateTotals(subtotal);

  return (
    <div className="cart-page">
      <header className="cart-page-head">
        <div>
          <p className="eyebrow">Shopping bag</p>
          <h1 className="serif">
            Your bag <span>{count} {count === 1 ? 'piece' : 'pieces'}</span>
          </h1>
        </div>
        <CheckoutSteps current={0} />
      </header>

      <div className="cart-page-layout">
        <div className="cart-page-items">
          {items.map((item, i) => (
            <CartLineItem
              key={item.key}
              item={item}
              index={i}
              onUpdateQuantity={updateQuantity}
              onRemove={removeItem}
            />
          ))}
          <Link to="/collection" className="cart-page-continue">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            Continue shopping
          </Link>
        </div>

        <aside className="cart-page-summary">
          <h2 className="serif">Order summary</h2>
          <dl className="cart-page-rows">
            <div>
              <dt>Subtotal</dt>
              <dd>
                <CountUp value={subtotal} format={money} duration={600} />
              </dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>{money(shipping)}</dd>
            </div>
            <div>
              <dt>Tax (8%)</dt>
              <dd>
                <CountUp value={tax} format={money} duration={600} />
              </dd>
            </div>
            <div className="cart-page-total">
              <dt>Total</dt>
              <dd>
                <CountUp value={total} format={money} duration={700} />
              </dd>
            </div>
          </dl>
          <Link to="/checkout" className="cart-cta cart-cta--full">
            Checkout
            <Arrow />
          </Link>
          <TrustRow />
        </aside>
      </div>

      {/* phones: the total and checkout stay within thumb reach */}
      <div className="cart-page-bar">
        <div>
          <span>Total</span>
          <strong>
            <CountUp value={total} format={money} duration={700} />
          </strong>
        </div>
        <Link to="/checkout" className="cart-cta">
          Checkout
          <Arrow />
        </Link>
      </div>
    </div>
  );
}
