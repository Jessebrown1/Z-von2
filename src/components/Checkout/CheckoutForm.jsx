import { useEffect, useState } from 'react';
import '../Cart/cartShared.css';
import './CheckoutForm.css';

const initialForm = {
  email: '',
  phone: '',
  firstName: '',
  lastName: '',
  address: '',
  deliveryNote: '',
};

// Paystack "channels": the popup opens straight on the method chosen here.
export const PAY_METHODS = [
  {
    id: 'mobile_money',
    label: 'Mobile money',
    hint: 'MTN, Telecel or AirtelTigo',
    icon: (
      <svg viewBox="0 0 24 24">
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <path d="M11 17h2" />
      </svg>
    ),
  },
  {
    id: 'card',
    label: 'Card',
    hint: 'Visa or Mastercard',
    icon: (
      <svg viewBox="0 0 24 24">
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path d="M3 10h18M7 15h3" />
      </svg>
    ),
  },
];

const REQUIRED_FIELDS = ['email', 'phone', 'firstName', 'lastName', 'address'];
const PHONE_PATTERN = /^[+]?[\d\s()-]{7,20}$/;

/*
  Collects contact + shipping details only. Card details are never handled
  by this form or this codebase — "Pay with Paystack" hands off to
  Paystack's own Inline popup, which captures the card on Paystack's PCI-
  compliant checkout, not ours.
*/
export default function CheckoutForm({ onSubmit, isSubmitting, submitLabel, error, prefill }) {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [method, setMethod] = useState('mobile_money');

  // Account details load async (a fetch to /api/auth/me), so this fills in
  // once they arrive rather than at mount — but only into fields the
  // customer hasn't already started typing into.
  useEffect(() => {
    if (!prefill) return;
    setForm((prev) => ({
      ...prev,
      email: prev.email || prefill.email || '',
      phone: prev.phone || prefill.phone || '',
      firstName: prev.firstName || prefill.firstName || '',
      lastName: prev.lastName || prefill.lastName || '',
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const validate = () => {
    const nextErrors = {};
    REQUIRED_FIELDS.forEach((field) => {
      if (!form[field].trim()) nextErrors[field] = 'Required';
    });
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) {
      nextErrors.email = 'Enter a valid email';
    }
    if (form.phone && !PHONE_PATTERN.test(form.phone)) {
      nextErrors.phone = 'Enter a valid phone number';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const [shakeKey, setShakeKey] = useState(0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) {
      setShakeKey((k) => k + 1);
      // bring the first problem into view
      window.setTimeout(() => document.querySelector('.checkout-field.has-error input, .checkout-field.has-error textarea')?.focus(), 0);
      return;
    }
    onSubmit(form, method);
  };

  const field = (name, label, props = {}, Tag = 'input') => (
    <label className={`checkout-field ${errors[name] ? 'has-error' : ''} ${form[name] ? 'is-filled' : ''}`} key={name}>
      <Tag
        value={form[name]}
        onChange={handleChange(name)}
        placeholder=" "
        aria-invalid={Boolean(errors[name])}
        {...props}
      />
      <span className="checkout-field-label">{label}</span>
      {props['data-hint'] && !errors[name] && <small className="checkout-field-hint">{props['data-hint']}</small>}
      {errors[name] && (
        <em key={shakeKey} className="checkout-field-error">
          {errors[name]}
        </em>
      )}
    </label>
  );

  const contactDone = form.email && form.phone && !errors.email && !errors.phone;
  const addressDone = form.firstName && form.lastName && form.address;

  return (
    <form className="checkout-form" onSubmit={handleSubmit} noValidate>
      <section className="checkout-card" style={{ '--i': 0 }}>
        <header className="checkout-card-head">
          <span className={`checkout-card-no ${contactDone ? 'is-done' : ''}`}>01</span>
          <div>
            <h2 className="serif">Contact</h2>
            <p>Where we send your receipt and delivery updates.</p>
          </div>
        </header>
        <div className="checkout-field-row">
          {field('email', 'Email', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
          {field('phone', 'Phone number', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', 'data-hint': 'e.g. +233 24 000 0000' })}
        </div>
      </section>

      <section className="checkout-card" style={{ '--i': 1 }}>
        <header className="checkout-card-head">
          <span className={`checkout-card-no ${addressDone ? 'is-done' : ''}`}>02</span>
          <div>
            <h2 className="serif">Delivery</h2>
            <p>We'll contact you to arrange delivery and confirm the delivery fee.</p>
          </div>
        </header>
        <div className="checkout-field-row">
          {field('firstName', 'First name', { autoComplete: 'given-name' })}
          {field('lastName', 'Last name', { autoComplete: 'family-name' })}
        </div>
        {field('address', 'Address', {
          autoComplete: 'street-address',
          'data-hint': 'House or landmark, street, area, or your GhanaPost GPS address',
        })}
        {field(
          'deliveryNote',
          'Delivery note (optional)',
          { rows: 3, 'data-hint': 'Landmarks, gate colour, best time to deliver' },
          'textarea'
        )}
      </section>

      <section className="checkout-card" style={{ '--i': 2 }}>
        <header className="checkout-card-head">
          <span className="checkout-card-no">03</span>
          <div>
            <h2 className="serif">Payment</h2>
            <p>Choose how you'd like to pay. Your card or wallet details go only to Paystack, never to this site.</p>
          </div>
        </header>
        <div className="checkout-methods" role="radiogroup" aria-label="How would you like to pay?">
          {PAY_METHODS.map((m) => (
            <label key={m.id} className={`checkout-method ${method === m.id ? 'is-on' : ''}`}>
              <input
                type="radio"
                name="payMethod"
                value={m.id}
                checked={method === m.id}
                onChange={() => setMethod(m.id)}
              />
              <span className="checkout-method-icon" aria-hidden="true">
                {m.icon}
              </span>
              <span className="checkout-method-text">
                <strong>{m.label}</strong>
                <small>{m.hint}</small>
              </span>
              <span className="checkout-method-tick" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="m6 12.5 4 4 8-9" />
                </svg>
              </span>
            </label>
          ))}
        </div>
        <p className="checkout-method-note">
          After you tap Pay, Paystack's secure window opens to finish your {method === 'card' ? 'card' : 'mobile money'} payment.
        </p>
      </section>

      {error && (
        <p className="checkout-form-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={`cart-cta cart-cta--full checkout-submit ${isSubmitting ? 'is-busy' : ''}`} disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <span className="checkout-spinner" aria-hidden="true" />
            Opening secure payment…
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="checkout-lock">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            {submitLabel} with {method === 'card' ? 'card' : 'mobile money'}
          </>
        )}
      </button>
    </form>
  );
}
