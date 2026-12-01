import crypto from 'node:crypto';
import { db } from '../db.js';

const TOKEN_TTL_MINUTES = 30;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Creates a single-use reset token for a user and returns the raw token (for the email link only). */
export async function createResetToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + TOKEN_TTL_MINUTES * 60 * 1000);

  // Only the newest link should work.
  await db.execute({
    sql: 'UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL',
    args: [now.toISOString(), userId],
  });
  await db.execute({
    sql: `INSERT INTO password_resets (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
    args: [hashToken(token), userId, expires.toISOString(), now.toISOString()],
  });
  return token;
}

/** True if the token exists, is unused and unexpired (doesn't use it up). */
export async function isResetTokenValid(token) {
  if (!token) return false;
  const { rows } = await db.execute({
    sql: 'SELECT 1 FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
    args: [hashToken(token), new Date().toISOString()],
  });
  return rows.length > 0;
}

/**
 * Marks the token used and returns its user id, or null if it's invalid,
 * expired or already used. A single UPDATE makes it impossible to use the
 * same link twice, even with two requests at once.
 */
export async function consumeResetToken(token) {
  if (!token) return null;
  const now = new Date().toISOString();
  const { rows } = await db.execute({
    sql: `UPDATE password_resets SET used_at = ?
          WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
          RETURNING user_id`,
    args: [now, hashToken(token), now],
  });
  return rows[0]?.user_id || null;
}

export { TOKEN_TTL_MINUTES };
