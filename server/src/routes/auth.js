import { Router } from 'express';
import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { createUser, getUserByEmail, getUserById, toPublicUser, updatePassword } from '../store/users.js';
import { createResetToken, consumeResetToken, isResetTokenValid, TOKEN_TTL_MINUTES } from '../store/passwordResets.js';
import { isEmailConfigured, sendEmail } from '../services/email.js';
import { requireAuth, signSession, setSessionCookie, clearSessionCookie } from '../middleware/auth.js';

const router = Router();
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const googleClient = process.env.GOOGLE_CLIENT_ID ? new OAuth2Client(process.env.GOOGLE_CLIENT_ID) : null;

router.post('/signup', express.json(), async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body || {};

    if (!email || !EMAIL_PATTERN.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
    if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    if (!firstName?.trim() || !lastName?.trim()) return res.status(400).json({ error: 'First and last name are required' });

    if (await getUserByEmail(email)) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await createUser({
      id: crypto.randomUUID(),
      email,
      passwordHash,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone?.trim(),
    });

    const token = signSession(user.id);
    setSessionCookie(res, token);
    res.status(201).json({ user: toPublicUser(user), token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/login', express.json(), async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

    const user = await getUserByEmail(email);
    if (!user) return res.status(401).json({ error: 'Incorrect email or password' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Incorrect email or password' });

    const token = signSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(user), token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// The client sends the ID token (JWT) it got back from Google's Identity
// Services button. We verify its signature and audience with Google
// directly — never trust a token just because the browser handed it to us.
router.post('/google', express.json(), async (req, res) => {
  try {
    if (!googleClient) {
      return res.status(500).json({ error: 'Google sign-in is not configured on the server' });
    }

    const { credential } = req.body || {};
    if (!credential) return res.status(400).json({ error: 'Missing Google credential' });

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();

    if (!payload?.email) return res.status(401).json({ error: 'Google did not return an email address' });
    if (!payload.email_verified) return res.status(401).json({ error: 'Google account email is not verified' });

    let user = await getUserByEmail(payload.email);
    if (!user) {
      // Google-only accounts still need *some* password hash to satisfy the
      // column — a random one nobody knows, so password login just can't
      // succeed for them (they always come back through Google instead).
      const unusablePassword = crypto.randomBytes(32).toString('hex');
      user = await createUser({
        id: crypto.randomUUID(),
        email: payload.email,
        passwordHash: await bcrypt.hash(unusablePassword, 12),
        firstName: payload.given_name || 'Customer',
        lastName: payload.family_name || 'Member',
        phone: null,
      });
    }

    const token = signSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(user), token });
  } catch (err) {
    res.status(401).json({ error: 'Could not verify Google sign-in' });
  }
});

// ---- Forgot / reset password ----

const isProduction = process.env.NODE_ENV === 'production';

// Small in-memory limiter so the endpoint can't be used to spam inboxes.
const resetRequests = new Map(); // key -> [timestamps]
function tooManyRequests(key, limit, windowMs) {
  const now = Date.now();
  const recent = (resetRequests.get(key) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  resetRequests.set(key, recent);
  return recent.length > limit;
}

/** Where the reset link should point: the site the request came from, if it's one of ours. */
function frontendBase(req) {
  const allowed = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const origin = req.get('origin');
  if (origin && (allowed.includes(origin) || (!isProduction && /^http:\/\/localhost:\d+$/.test(origin)))) {
    return origin;
  }
  return allowed[0];
}

function resetEmail(firstName, link) {
  const name = firstName ? ` ${firstName}` : '';
  const text = [
    `Hi${name},`,
    '',
    'We received a request to reset the password for your Jesse Brown account.',
    `Use this link to choose a new password. It works once and expires in ${TOKEN_TTL_MINUTES} minutes:`,
    '',
    link,
    '',
    "If you didn't ask for this, you can ignore this email. Your password won't change.",
    '',
    'Jesse Brown',
  ].join('\n');

  const html = `
  <div style="background:#0a0a0a;padding:40px 16px;font-family:Helvetica,Arial,sans-serif;color:#e9e5dd">
    <div style="max-width:480px;margin:0 auto;background:#111110;border:1px solid #3a3220;border-radius:8px;padding:36px 32px">
      <p style="margin:0 0 24px;font-family:Georgia,serif;font-size:24px;font-style:italic;letter-spacing:1px;color:#e8c98a">Jesse Brown</p>
      <p style="margin:0 0 12px;font-size:15px">Hi${name},</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#b9b4a8">
        We received a request to reset the password for your Jesse Brown account. The button below works once and expires in ${TOKEN_TTL_MINUTES} minutes.
      </p>
      <a href="${link}" style="display:inline-block;background:#c9a961;color:#050505;text-decoration:none;padding:14px 26px;border-radius:999px;font-size:13px;letter-spacing:2px;text-transform:uppercase">Reset password</a>
      <p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#8a8579">
        If you didn't ask for this, you can ignore this email. Your password won't change.
      </p>
    </div>
  </div>`;
  return { text, html };
}

router.post('/forgot-password', express.json(), async (req, res) => {
  // Same answer whether or not the email has an account, so this can't be
  // used to find out who shops here.
  const generic = { ok: true, message: "If there's an account for that email, we've sent a link to reset the password." };
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ error: 'Enter a valid email' });

    // On the live site, don't claim a link was sent when email isn't set up.
    if (isProduction && !isEmailConfigured()) {
      return res.status(503).json({
        error: "Password reset emails aren't available right now. Please contact us and we'll help you get back in.",
      });
    }

    if (tooManyRequests(`ip:${req.ip}`, 10, 15 * 60 * 1000) || tooManyRequests(`email:${email}`, 3, 15 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many reset requests. Please wait a few minutes and try again.' });
    }

    const user = await getUserByEmail(email);
    if (user) {
      const token = await createResetToken(user.id);
      const link = `${frontendBase(req)}/reset-password?token=${token}`;
      const { text, html } = resetEmail(user.firstName, link);
      await sendEmail({ to: user.email, subject: 'Reset your Jesse Brown password', text, html });
    }
    res.json(generic);
  } catch (err) {
    console.error('forgot-password failed:', err);
    res.json(generic);
  }
});

router.get('/reset-password/:token', async (req, res) => {
  try {
    res.json({ valid: await isResetTokenValid(req.params.token) });
  } catch {
    res.json({ valid: false });
  }
});

router.post('/reset-password', express.json(), async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const userId = await consumeResetToken(token);
    if (!userId) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
    }

    await updatePassword(userId, await bcrypt.hash(password, 12));
    const user = await getUserById(userId);

    // Sign them straight in with the new password.
    const session = signSession(user.id);
    setSessionCookie(res, session);
    res.json({ user: toPublicUser(user), token: session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await getUserById(req.userId);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    res.json({ user: toPublicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
