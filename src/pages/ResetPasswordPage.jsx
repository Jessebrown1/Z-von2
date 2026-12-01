import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { checkResetToken } from '../utils/authApi';
import './AuthPage.css';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { resetPassword } = useAuth();
  const navigate = useNavigate();

  const [linkState, setLinkState] = useState(token ? 'checking' : 'invalid'); // checking | valid | invalid
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    checkResetToken(token)
      .then(({ valid }) => setLinkState(valid ? 'valid' : 'invalid'))
      .catch(() => setLinkState('invalid'));
  }, [token]);

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError("Those passwords don't match.");

    setIsSubmitting(true);
    try {
      const user = await resetPassword({ token, password: form.password });
      navigate(user.role === 'admin' ? '/admin' : '/account/orders', { replace: true });
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      if (err.status === 400 && /invalid|expired/i.test(err.message || '')) setLinkState('invalid');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (linkState === 'checking') {
    return (
      <AuthLayout eyebrow="Reset password" title="One moment">
        <p className="auth-note">Checking your link…</p>
      </AuthLayout>
    );
  }

  if (linkState === 'invalid') {
    return (
      <AuthLayout eyebrow="Reset password" title="Link Expired">
        <div className="auth-form">
          <p className="auth-note">
            This reset link is invalid, has already been used, or has expired. Links work once and last 30 minutes.
          </p>
          <Link to="/forgot-password" className="auth-submit auth-submit--link">
            Get a new link
          </Link>
        </div>
        <p className="auth-switch">
          <Link to="/login">Back to sign in</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout eyebrow="Reset password" title="New Password">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <p className="auth-note">Choose a new password with at least 8 characters.</p>
        <PasswordField
          label="New password"
          value={form.password}
          onChange={handleChange('password')}
          autoComplete="new-password"
          required
        />
        <PasswordField
          label="Confirm new password"
          value={form.confirm}
          onChange={handleChange('confirm')}
          autoComplete="new-password"
          required
        />

        {error && <p className="auth-form-error">{error}</p>}

        <button type="submit" className="auth-submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save and sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}
