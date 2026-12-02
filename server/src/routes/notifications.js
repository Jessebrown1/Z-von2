import express, { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listNotifications, markNotificationsRead } from '../store/notifications.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const notifications = await listNotifications(req.userId);
    res.json({ notifications, unread: notifications.filter((n) => !n.readAt).length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/read', express.json(), async (req, res) => {
  try {
    await markNotificationsRead(req.userId, req.body?.ids);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
