import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CheckoutForm, OrderSummary, calculateTotals } from '../components/Checkout';
import { Button } from '../components/UI';
import { CheckoutSteps, TrustRow } from '../components/Cart/cartShared';
import InstallApp from '../components/InstallApp/InstallApp';
import { recordOrder } from '../components/InstallApp/installNudgeState';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../utils/helpers';
import { initializePayment, verifyPayment } from '../utils/paymentsApi';
import { payWithPaystack, PaystackCancelledError } from '../utils/paystack';
import './CheckoutPage.css';

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [order, setOrder] = useState(null);

  const { total } = calculateTotals(subtotal);

  const handlePlaceOrder = async (form, method) => {
    setError(null);
    setIsSubmitting(true);

    try {
      const shippingAddress = {
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        address: form.address,
        deliveryNote: form.deliveryNote,
      };

      const payload = items.map((item) => ({
        id: item.productId,
        quantity: item.quantity,
        size: item.size,
        color: item.color,
      }));

      const init = await initializePayment({ email: form.email, items: payload, shippingAddress });

      const transaction = await payWithPaystack({
        // Always the browser's own key — never trust a key handed back by
        // the server here, since a stale/placeholder value on that end
        // would silently override a correctly configured one on this end.
        publicKey: import.meta.env.VITE_PAYSTACK_PUBLIC_KEY,
        email: form.email,
        amount: init.amount,
        currency: init.currency,
        reference: init.reference,
        channels: method ? [method] : undefined,
        metadata: {
          shippingAddress,
          custom_fields: [
            {
              display_name: 'Phone Number',
              variable_name: 'phone_number',
              value: form.phone,
            },
            {
              display_name: 'Delivery Address',
              variable_name: 'delivery_address',
              value: form.address,
            },
            {
              display_name: 'Delivery Note',
              variable_name: 'delivery_note',
              value: form.deliveryNote || 'None',
            },
          ],
        },
      });

      const result = await verifyPayment(transaction.reference);

      setOrder({ id: result.reference, email: result.email, name: form.firstName.trim() });
      recordOrder();
      clearCart();
    } catch (err) {
      if (err instanceof PaystackCancelledError) {
        setError(null); // customer just closed the popup — no need to shout
      } else {
        setError(err.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (order) {
    return (
      <div className="checkout-page checkout-page--confirmation">
        <div className="checkout-done">
          <span className="checkout-done-mark" aria-hidden="true">
            <svg viewBox="0 0 52 52">
              <circle cx="26" cy="26" r="24" />
              <path d="m15 27 7 7 15-16" />
            </svg>
          </span>
          <p className="eyebrow">Order confirmed</p>
          <h1 className="serif">Thank you{order.name ? `, ${order.name}` : ''}.</h1>
          <p className="checkout-confirmation-copy">
            Your order <strong>{order.id}</strong> is placed and paid. We'll let you know the moment it's packed, then
            contact you to arrange delivery and confirm the delivery fee.
          </p>
          <ol className="checkout-done-steps">
            <li className="is-done">Paid</li>
            <li>Packed</li>
            <li>Delivered</li>
          </ol>
          <div className="checkout-done-app">
            <p>Get notified when it's packed, right on your home screen.</p>
            <InstallApp className="checkout-done-app-btn" label="Get the app" />
          </div>
          <div className="checkout-confirmation-actions">
            <Button to="/collection" variant="solid">
              Continue shopping
            </Button>
            {isAuthenticated && (
              <Button to="/account/orders" variant="outline">
                View my orders
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) return <Navigate to="/cart" replace />;

  return (
    <div className="checkout-page">
      <header className="checkout-page-head">
        <div>
          <p className="eyebrow">Secure checkout</p>
          <h1 className="serif">Checkout</h1>
        </div>
        <CheckoutSteps current={1} />
      </header>
      <div className="checkout-page-layout">
        <div className="checkout-page-main">
          <CheckoutForm
            onSubmit={handlePlaceOrder}
            isSubmitting={isSubmitting}
            error={error}
            submitLabel={`Pay ${formatPrice(total)}`}
            prefill={user}
          />
          <TrustRow />
        </div>
        <OrderSummary items={items} subtotal={subtotal} />
      </div>
    </div>
  );
}
