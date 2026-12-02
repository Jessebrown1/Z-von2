import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchNotifications, markNotificationsRead } from '../../utils/notificationsApi';
import './NotificationBell.css';

const POLL_MS = 60000;

function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Shows a phone/desktop notification for news that arrives while the shop is open. */
async function showSystemNotice(n) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const options = { body: n.body, icon: '/icons/signature-192.png', badge: '/icons/signature-favicon-64.png', tag: n.id, data: { link: n.link } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(n.title, options);
    else new Notification(n.title, options);
  } catch {
    /* some browsers block this; the bell still shows it */
  }
}

/**
 * Order news for signed-in customers ("Your order is packed"). Checks every
 * minute and when the tab comes back into focus; new news also pops a short
 * toast, and a system notification if they've turned alerts on.
 */
export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [permission, setPermission] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const seen = useRef(null); // ids we've already shown, null until the first load
  const rootRef = useRef(null);

  const unread = items.filter((n) => !n.readAt).length;

  const load = useCallback(async () => {
    try {
      const { notifications } = await fetchNotifications();
      setItems(notifications);
      if (seen.current) {
        const fresh = notifications.filter((n) => !n.readAt && !seen.current.has(n.id));
        if (fresh.length) {
          setToast(fresh[0]);
          window.setTimeout(() => setToast(null), 7000);
          fresh.forEach(showSystemNotice);
        }
      }
      seen.current = new Set(notifications.map((n) => n.id));
    } catch {
      /* offline or signed out: try again next round */
    }
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    const onFocus = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => rootRef.current && !rootRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && unread) {
      markNotificationsRead().catch(() => {});
      // keep them highlighted while the panel is open, mark read in state on close
      window.setTimeout(() => setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() }))), 2500);
    }
  };

  const enableAlerts = async () => {
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="notif" ref={rootRef}>
      <button
        type="button"
        className={`notif-btn ${unread ? 'has-unread' : ''}`}
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span className="notif-count" key={unread}>
            {unread}
          </span>
        )}
      </button>

      <div className={`notif-panel ${open ? 'is-open' : ''}`} role="dialog" aria-label="Notifications">
        <p className="notif-head">Notifications</p>
        {items.length === 0 ? (
          <p className="notif-empty">No news yet. We'll let you know here when your order is packed.</p>
        ) : (
          <ul className="notif-list" data-lenis-prevent>
            {items.map((n) => (
              <li key={n.id} className={n.readAt ? '' : 'is-unread'}>
                <Link to={n.link || '/account/orders'} onClick={() => setOpen(false)}>
                  <strong>{n.title}</strong>
                  <span>{n.body}</span>
                  <time dateTime={n.createdAt}>{timeAgo(n.createdAt)}</time>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {permission === 'default' && (
          <button type="button" className="notif-enable" onClick={enableAlerts}>
            Also alert me on this device
          </button>
        )}
      </div>

      {toast && !open && (
        <Link to={toast.link || '/account/orders'} className="notif-toast" role="status" onClick={() => setToast(null)}>
          <strong>{toast.title}</strong>
          <span>{toast.body}</span>
        </Link>
      )}
    </div>
  );
}
