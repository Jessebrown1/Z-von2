import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { requestPasswordReset } from '../utils/authApi';
import './AuthPage.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setSentTo(email.trim());
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <AuthLayout eyebrow="Check your inbox" title="Link Sent">
        <div className="auth-form">
          <p className="auth-form-success">
            If there's a Jesse Brown account for <strong>{sentTo}</strong>, we've sent a link to reset your password. It
            expires in 30 minutes.
          </p>
          <p className="auth-note">Can't see it? Check your spam folder, or try again in a minute.</p>
          <button type="button" className="auth-submit auth-submit--ghost" onClick={() => setSentTo('')}>
            Send another link
          </button>
        </div>
        <p className="auth-switch">
          Remembered it? <Link to="/login">Back to sign in</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout eyebrow="Forgot password" title="Reset Password">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <p className="auth-note">Enter the email you signed up with and we'll send you a link to choose a new password.</p>
        <label className="auth-field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            autoFocus
          />
        </label>

        {error && <p className="auth-form-error">{error}</p>}

        <button type="submit" className="auth-submit" disabled={isSubmitting || !email.trim()}>
          {isSubmitting ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <p className="auth-switch">
        Remembered it? <Link to="/login">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}
