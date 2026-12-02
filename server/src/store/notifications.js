import crypto from 'node:crypto';
import { db } from '../db.js';

// In-app messages for customers ("Your order is packed"). Shown under the
// bell in the shop header; email goes out alongside when it's configured.

function deserialize(row) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    link: row.link,
    orderReference: row.order_reference,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}

export async function createNotification({ userId, title, body, link = null, orderReference = null }) {
  const id = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO notifications (id, user_id, title, body, link, order_reference, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [id, userId, title, body, link, orderReference, new Date().toISOString()],
  });
  return id;
}

export async function listNotifications(userId, limit = 30) {
  const { rows } = await db.execute({
    sql: 'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    args: [userId, limit],
  });
  return rows.map(deserialize);
}

export async function markNotificationsRead(userId, ids) {
  const now = new Date().toISOString();
  if (Array.isArray(ids) && ids.length) {
    const list = ids.slice(0, 100).map(String);
    await db.execute({
      sql: `UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL AND id IN (${list.map(() => '?').join(',')})`,
      args: [now, userId, ...list],
    });
  } else {
    await db.execute({
      sql: 'UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL',
      args: [now, userId],
    });
  }
}
