import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProducts } from '../../context/ProductsContext';
import { cutoutImage, formatPrice } from '../../utils/helpers';
import { fetchAllOrders, setOrderStatus } from '../../utils/adminApi';
import { CountUp } from './adminMotion';
import './AdminOrders.css';

const STATUS_LABELS = { pending: 'Pending', paid: 'Paid', packed: 'Packed', completed: 'Completed', cancelled: 'Cancelled' };

// What an order can move to next, from its current status.
// paid -> packed (the customer is notified) -> completed (delivered and done)
const NEXT_STATUS = { paid: 'packed', packed: 'completed', completed: null, pending: null, cancelled: null };
const NEXT_LABEL = { packed: 'Mark packed', completed: 'Mark delivered' };

// Orders in these statuses can still be cancelled from the dashboard.
const CANCELLABLE_STATUSES = new Set(['pending', 'paid']);

const FILTERS = [
  { id: 'all', label: 'All orders' },
  { id: 'paid', label: 'To pack' },
  { id: 'packed', label: 'Packed' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const SORTS = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  highest: (a, b) => b.amount - a.amount,
  lowest: (a, b) => a.amount - b.amount,
};

const money = (pesewas, currency = 'GHS') => formatPrice(pesewas / 100, currency);

function formatWhen(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' · ' +
    d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function initials(order) {
  const name = order.customerName || order.email || '?';
  const parts = name.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

export default function AdminOrders() {
  const { getProductById } = useProducts();
  const [orders, setOrders] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [updatingRef, setUpdatingRef] = useState(null);
  const [justUpdated, setJustUpdated] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [openRef, setOpenRef] = useState(null);
  const [copied, setCopied] = useState(null);
  const [notice, setNotice] = useState(null);
  const navigate = useNavigate();

  const load = () => {
    setLoadError(null);
    fetchAllOrders()
      .then(({ orders }) => setOrders(orders))
      .catch((err) => {
        // A 401 means the session is genuinely gone, so send the admin back to sign in.
        if (err.status === 401) {
          navigate('/login', { replace: true, state: { from: '/admin' } });
          return;
        }
        setLoadError(err.message || 'Could not load orders.');
      });
  };

  useEffect(load, []);

  const changeStatus = async (order, status) => {
    setUpdatingRef(order.reference);
    setActionError(null);
    try {
      const res = await setOrderStatus(order.reference, status);
      // update in place so the card can animate instead of the list reloading
      setOrders((prev) => prev.map((o) => (o.reference === order.reference ? { ...o, ...(res?.order || {}), status } : o)));
      if (status === 'packed') {
        const who = order.customerName || order.shippingAddress?.firstName || order.email;
        const how = [res?.notified?.inApp && 'in the app', res?.notified?.email && 'by email'].filter(Boolean).join(' and ');
        setNotice(how ? `Packed. ${who} has been notified ${how}.` : `Packed. ${who} has no account and email isn't set up, so contact them directly.`);
        window.setTimeout(() => setNotice(null), 6000);
      }
      setJustUpdated(order.reference);
      setTimeout(() => setJustUpdated((r) => (r === order.reference ? null : r)), 1200);
    } catch (err) {
      setActionError(err.message || 'Could not update the order.');
    } finally {
      setUpdatingRef(null);
    }
  };

  const handleAdvance = (order) => {
    const next = NEXT_STATUS[order.status];
    if (next) changeStatus(order, next);
  };

  const handleCancel = (order) => {
    if (!window.confirm(`Cancel order ${order.reference}? This can't be undone.`)) return;
    changeStatus(order, 'cancelled');
  };

  const copyRef = async (ref) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopied(ref);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      /* clipboard blocked: ignore */
    }
  };

  const counts = useMemo(
    () => (orders || []).reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] || 0) + 1 }), { all: orders?.length || 0 }),
    [orders]
  );

  const revenue = useMemo(
    () => (orders || []).filter((o) => ['paid', 'packed', 'completed'].includes(o.status)).reduce((s, o) => s + o.amount, 0),
    [orders]
  );

  const visible = useMemo(() => {
    if (!orders) return [];
    const q = query.trim().toLowerCase();
    return orders
      .filter((o) => filter === 'all' || o.status === filter)
      .filter((o) => {
        if (!q) return true;
        const names = (o.items || []).map((l) => getProductById(l.id)?.name || '').join(' ');
        return [o.reference, o.customerName, o.email, names].join(' ').toLowerCase().includes(q);
      })
      .sort(SORTS[sort]);
  }, [orders, filter, query, sort, getProductById]);

  if (loadError) {
    return (
      <p className="admin-error">
        {loadError}{' '}
        <button type="button" onClick={load}>
          Retry
        </button>
      </p>
    );
  }
  if (!orders) {
    return (
      <div className="ord-loading" role="status">
        <span className="ord-spinner" aria-hidden="true" />
        Loading orders…
      </div>
    );
  }

  const currency = orders[0]?.currency || 'GHS';

  return (
    <div className="ord">
      {actionError && <p className="admin-error">{actionError}</p>}
      {notice && (
        <p className="ord-notice" role="status">
          {notice}
        </p>
      )}

      {/* status cards double as filters */}
      <div className="ord-summary" role="tablist" aria-label="Filter orders by status">
        {FILTERS.map((f, i) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`ord-stat ord-stat--${f.id} ${filter === f.id ? 'is-on' : ''}`}
            style={{ '--i': i }}
            onClick={() => setFilter(f.id)}
          >
            <span className="ord-stat-label">{f.label}</span>
            <strong className="ord-stat-value">
              <CountUp value={counts[f.id] || 0} />
            </strong>
          </button>
        ))}
        <div className="ord-stat ord-stat--revenue" style={{ '--i': FILTERS.length }}>
          <span className="ord-stat-label">Revenue (paid)</span>
          <strong className="ord-stat-value">
            <CountUp value={revenue} format={(v) => money(v, currency)} />
          </strong>
        </div>
      </div>

      <div className="ord-toolbar">
        <label className="ord-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            placeholder="Search by name, email, reference or product"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search orders"
          />
        </label>
        <label className="ord-sort">
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort orders">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option>
            <option value="lowest">Lowest amount</option>
          </select>
        </label>
      </div>

      <p className="ord-count">
        Showing <b>{visible.length}</b> of {orders.length} orders
      </p>

      {visible.length === 0 ? (
        <div className="ord-empty">
          <p>{orders.length === 0 ? 'No orders yet.' : 'No orders match.'}</p>
          {orders.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <ul className="ord-list" key={`${filter}-${sort}`}>
          {visible.map((order, i) => {
            const next = NEXT_STATUS[order.status];
            const isOpen = openRef === order.reference;
            const busy = updatingRef === order.reference;
            const ship = order.shippingAddress || {};
            return (
              <li
                key={order.reference}
                className={`ord-card is-${order.status} ${justUpdated === order.reference ? 'is-flash' : ''}`}
                style={{ '--i': Math.min(i, 12) }}
              >
                <div className="ord-card-main">
                  <span className="ord-avatar" aria-hidden="true">
                    {initials(order)}
                  </span>

                  <div className="ord-who">
                    <p className="ord-name">{order.customerName || order.email}</p>
                    <p className="ord-sub">
                      {order.customerName && <span>{order.email}</span>}
                      <span>{formatWhen(order.createdAt)}</span>
                    </p>
                    <button type="button" className="ord-ref" onClick={() => copyRef(order.reference)} title="Copy reference">
                      {order.reference}
                      <span className="ord-ref-hint">{copied === order.reference ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="ord-items">
                    <div className="ord-thumbs" aria-hidden="true">
                      {(order.items || []).slice(0, 3).map((line, k) => {
                        const p = getProductById(line.id);
                        return (
                          <span key={`${line.id}-${k}`} className="ord-thumb" style={{ '--k': k }}>
                            {p?.images?.[0] ? <img src={cutoutImage(p.images[0], 120)} alt="" loading="lazy" /> : '?'}
                          </span>
                        );
                      })}
                    </div>
                    <ul className="ord-lines">
                      {(order.items || []).map((line, k) => {
                        const p = getProductById(line.id);
                        const variant = [line.size, line.color].filter(Boolean).join(' · ');
                        return (
                          <li key={`${line.id}-${k}`}>
                            {p?.name || 'Removed product'} <b>×{line.quantity}</b>
                            {variant && <span> {variant}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="ord-side">
                    <strong className="ord-amount">{money(order.amount, order.currency)}</strong>
                    <span className={`order-status order-status--${order.status}`}>{STATUS_LABELS[order.status]}</span>
                  </div>
                </div>

                <div className="ord-actions">
                  <button
                    type="button"
                    className="ord-details-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenRef(isOpen ? null : order.reference)}
                  >
                    {isOpen ? 'Hide details' : 'Delivery details'}
                    <span className={`ord-chev ${isOpen ? 'is-open' : ''}`} aria-hidden="true">
                      ⌄
                    </span>
                  </button>
                  <div className="ord-action-btns">
                    {CANCELLABLE_STATUSES.has(order.status) && (
                      <button type="button" className="ord-cancel" disabled={busy} onClick={() => handleCancel(order)}>
                        Cancel
                      </button>
                    )}
                    {next && (
                      <button type="button" className="ord-advance" disabled={busy} onClick={() => handleAdvance(order)}>
                        {busy ? 'Updating…' : NEXT_LABEL[next]}
                      </button>
                    )}
                  </div>
                </div>

                <div className={`ord-details ${isOpen ? 'is-open' : ''}`}>
                  <div className="ord-details-inner">
                    <dl>
                      <div>
                        <dt>Deliver to</dt>
                        <dd>{[ship.firstName, ship.lastName].filter(Boolean).join(' ') || order.customerName || 'Not given'}</dd>
                      </div>
                      <div>
                        <dt>Phone</dt>
                        <dd>{ship.phone ? <a href={`tel:${ship.phone}`}>{ship.phone}</a> : 'Not given'}</dd>
                      </div>
                      <div className="ord-wide">
                        <dt>Address</dt>
                        <dd>{ship.address || 'Not given'}</dd>
                      </div>
                      {ship.deliveryNote && (
                        <div className="ord-wide">
                          <dt>Delivery note</dt>
                          <dd>{ship.deliveryNote}</dd>
                        </div>
                      )}
                      <div>
                        <dt>Email</dt>
                        <dd>
                          <a href={`mailto:${order.email}`}>{order.email}</a>
                        </dd>
                      </div>
                      <div>
                        <dt>Paid</dt>
                        <dd>{order.paidAt ? formatWhen(order.paidAt) : 'Not paid'}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
