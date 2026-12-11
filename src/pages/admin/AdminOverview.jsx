import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProducts } from '../../context/ProductsContext';
import { cutoutImage, formatPrice } from '../../utils/helpers';
import { fetchAllOrders } from '../../utils/adminApi';
import { CountUp } from './adminMotion';
import './AdminOverview.css';

const SALE_STATUSES = new Set(['paid', 'packed', 'completed']);
const GOAL_KEY = 'zevon_admin_monthly_goal';
const DONUT_COLORS = ['var(--adm-accent)', 'var(--adm-red)', 'var(--adm-donut-3)', 'var(--adm-donut-4)', 'var(--adm-donut-5)'];

const money = (pesewas, currency = 'GHS') => formatPrice(pesewas / 100, currency);
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const dayKey = (d) => d.toISOString().slice(0, 10);

function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hour${s < 7200 ? '' : 's'} ago`;
  if (s < 172800) return 'yesterday';
  if (s < 604800) return `${Math.floor(s / 86400)} days ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function pctChange(now, before) {
  if (!before) return now ? 100 : 0;
  return Math.round(((now - before) / before) * 100);
}

function readGoal() {
  try {
    const v = Number(localStorage.getItem(GOAL_KEY));
    return v > 0 ? v : 5000;
  } catch {
    return 5000;
  }
}

function buildStats(orders, getProductById) {
  const sales = orders.filter((o) => SALE_STATUSES.has(o.status));
  const currency = orders[0]?.currency || 'GHS';
  const now = new Date();
  const thisMonth = monthKey(now);
  const lastMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));

  const byMonth = new Map();
  const byDay = new Map();
  const productUnits = new Map();
  const categoryAll = new Map();
  const categoryMonth = new Map();
  let units = 0;

  for (const o of sales) {
    const d = new Date(o.createdAt);
    const m = monthKey(d);
    const entry = byMonth.get(m) || { revenue: 0, orders: 0 };
    entry.revenue += o.amount;
    entry.orders += 1;
    byMonth.set(m, entry);
    byDay.set(dayKey(d), (byDay.get(dayKey(d)) || 0) + o.amount);

    for (const line of o.items || []) {
      const qty = Number(line.quantity) || 1;
      units += qty;
      productUnits.set(line.id, (productUnits.get(line.id) || 0) + qty);
      const category = getProductById(line.id)?.category || 'Other';
      categoryAll.set(category, (categoryAll.get(category) || 0) + qty);
      if (m === thisMonth) categoryMonth.set(category, (categoryMonth.get(category) || 0) + qty);
    }
  }

  // last 6 months, oldest first
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = monthKey(d);
    return { key, label: d.toLocaleDateString('en-GB', { month: 'short' }), ...(byMonth.get(key) || { revenue: 0, orders: 0 }) };
  });

  // 30 days, oldest first. Normally the last 30 days; if there were no
  // sales in that window, the 30 days up to the most recent sale instead,
  // so the chart is never blank just because things are quiet.
  const lastSale = sales.reduce((m, o) => (o.createdAt > m ? o.createdAt : m), '');
  const windowEnd =
    lastSale && now - new Date(lastSale) > 29 * 86400000 ? new Date(lastSale) : now;
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(windowEnd);
    d.setDate(d.getDate() - 29 + i);
    const key = dayKey(d);
    return { key, label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), amount: byDay.get(key) || 0 };
  });
  const activeDays = days.filter((d) => d.amount > 0);
  const isRecent = windowEnd === now;
  const rangeLabel = isRecent ? 'Last 30 days' : `${days[0].label} to ${days[days.length - 1].label}`;
  const best = activeDays.reduce((a, b) => (b.amount > (a?.amount || 0) ? b : a), null);
  const lowest = activeDays.reduce((a, b) => (!a || b.amount < a.amount ? b : a), null);

  const [topId, topUnits] = [...productUnits.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  const useMonth = categoryMonth.size > 0;
  const categories = [...(useMonth ? categoryMonth : categoryAll).entries()].sort((a, b) => b[1] - a[1]);

  const revenue = sales.reduce((s, o) => s + o.amount, 0);
  return {
    currency,
    revenue,
    salesCount: sales.length,
    avgOrder: sales.length ? revenue / sales.length : 0,
    units,
    customers: new Set(orders.map((o) => o.email)).size,
    pending: orders.filter((o) => o.status === 'pending').length,
    toFulfil: orders.filter((o) => o.status === 'paid').length,
    thisMonth: byMonth.get(thisMonth) || { revenue: 0, orders: 0 },
    lastMonth: byMonth.get(lastMonth) || { revenue: 0, orders: 0 },
    months,
    days,
    rangeLabel,
    best,
    lowest,
    top: topId ? { product: getProductById(topId), units: topUnits } : null,
    categories,
    categoriesScope: useMonth ? 'this month' : 'all time',
    recent: [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
  };
}

function exportCsv(orders, getProductById) {
  const rows = [['Reference', 'Date', 'Customer', 'Email', 'Status', 'Amount', 'Currency', 'Items']];
  for (const o of orders) {
    rows.push([
      o.reference,
      o.createdAt,
      o.customerName || '',
      o.email,
      o.status,
      (o.amount / 100).toFixed(2),
      o.currency,
      (o.items || []).map((l) => `${getProductById(l.id)?.name || l.id} x${l.quantity}`).join('; '),
    ]);
  }
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `jesse-brown-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- small pieces ---------- */

function Trend({ value }) {
  if (!value) return <span className="ov-trend" aria-hidden="true" />;
  const up = value > 0;
  return (
    <span className={`ov-trend ${up ? 'is-up' : 'is-down'}`} aria-label={`${up ? 'up' : 'down'} ${Math.abs(value)}%`}>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d={up ? 'M2 8l4-4 4 4' : 'M2 4l4 4 4-4'} />
      </svg>
    </span>
  );
}

function MonthBars({ months, mode, currency }) {
  const values = months.map((m) => (mode === 'revenue' ? m.revenue : m.orders));
  const max = Math.max(1, ...values);
  const peak = values.indexOf(Math.max(...values));
  const highlight = values[peak] > 0 ? peak : months.length - 1;

  return (
    <div className="ov-bars">
      {months.map((m, i) => {
        const v = values[i];
        const change = i > 0 ? pctChange(v, values[i - 1]) : null;
        const isHi = i === highlight;
        return (
          <div key={m.key} className="ov-bar-col" style={{ '--i': i }}>
            <div className="ov-bar-track">
              <div
                className={`ov-bar ${isHi ? 'is-hi' : ''}`}
                style={{ height: `${Math.max(14, (v / max) * 80)}%` }}
                title={mode === 'revenue' ? money(v, currency) : `${v} orders`}
              >
                {isHi && (
                  <span className="ov-bar-tip">{mode === 'revenue' ? money(v, currency) : `${v} orders`}</span>
                )}
                {change !== null && (
                  <span className={`ov-chip ${change >= 0 ? 'is-up' : 'is-down'}`}>
                    {change >= 0 ? '+' : ''}
                    {change}%
                  </span>
                )}
              </div>
            </div>
            <span className="ov-bar-label">{m.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Daily revenue as candle-style sticks: lime when up on the day before, red when down. */
function DailyChart({ days, currency }) {
  const W = 560;
  const H = 230;
  const pad = { l: 40, r: 8, t: 14, b: 26 };
  const max = Math.max(1, ...days.map((d) => d.amount)) * 1.15;
  const x = (i) => pad.l + ((i + 0.5) * (W - pad.l - pad.r)) / days.length;
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const active = days.filter((d) => d.amount > 0);
  const avg = active.length ? active.reduce((s, d) => s + d.amount, 0) / active.length : 0;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const bw = Math.max(4, ((W - pad.l - pad.r) / days.length) * 0.42);

  return (
    <svg className="ov-daily" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily revenue, last 30 days">
      {ticks.map((t) => (
        <text key={t} x={pad.l - 8} y={y(t) + 4} className="ov-axis" textAnchor="end">
          {t >= 100000 ? `${Math.round(t / 100000)}k` : Math.round(t / 100)}
        </text>
      ))}
      {avg > 0 && (
        <g>
          <line x1={pad.l} x2={W - pad.r} y1={y(avg)} y2={y(avg)} className="ov-avg-line" />
          <rect x={pad.l - 36} y={y(avg) - 10} width="34" height="20" rx="10" className="ov-avg-pill" />
          <text x={pad.l - 19} y={y(avg) + 4} textAnchor="middle" className="ov-avg-text">
            avg
          </text>
        </g>
      )}
      {days.map((d, i) => {
        if (!d.amount) return <circle key={d.key} cx={x(i)} cy={y(0)} r="1.6" className="ov-zero" />;
        const prev = days[i - 1]?.amount || 0;
        const up = d.amount >= prev;
        const top = y(Math.max(d.amount, prev));
        const bottom = y(Math.min(d.amount, prev));
        const bodyH = Math.max(6, bottom - top);
        return (
          <g key={d.key} className={up ? 'is-up' : 'is-down'} style={{ '--i': i }}>
            <title>
              {d.label}: {money(d.amount, currency)}
            </title>
            <line x1={x(i)} x2={x(i)} y1={top - 8} y2={Math.min(y(0), top + bodyH + 8)} className="ov-wick" />
            <rect x={x(i) - bw / 2} y={top} width={bw} height={bodyH} rx={bw / 2} className="ov-body" />
          </g>
        );
      })}
      {days.map((d, i) =>
        i % 6 === 2 ? (
          <text key={`l-${d.key}`} x={x(i)} y={H - 6} textAnchor="middle" className="ov-axis">
            {d.label}
          </text>
        ) : null
      )}
    </svg>
  );
}

/** Half-donut of units sold by category. */
function CategoryGauge({ categories }) {
  const total = categories.reduce((s, [, n]) => s + n, 0);
  const r = 80;
  const cx = 110;
  const cy = 104;
  let angle = Math.PI;
  const arcs = categories.slice(0, 5).map(([name, n], i) => {
    const sweep = total ? (n / total) * Math.PI : 0;
    const a0 = angle;
    const a1 = angle - sweep + (sweep > 0.06 ? 0.03 : 0);
    angle -= sweep;
    const p = (a) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return { name, n, color: DONUT_COLORS[i], d: `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}` };
  });

  return (
    <svg viewBox="0 0 220 120" className="ov-gauge" role="img" aria-label="Units sold by category">
      <path d={`M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`} className="ov-gauge-track" />
      {arcs.map((a) => (
        <path key={a.name} d={a.d} stroke={a.color} className="ov-gauge-arc" pathLength="1" style={{ '--i': arcs.indexOf(a) }}>
          <title>
            {a.name}: {a.n}
          </title>
        </path>
      ))}
      <text x={cx} y={cy - 18} textAnchor="middle" className="ov-gauge-value">
        <CountUp value={total} />
      </text>
      <text x={cx} y={cy} textAnchor="middle" className="ov-gauge-label">
        pieces sold
      </text>
    </svg>
  );
}

/* ---------- the dashboard ---------- */

export default function AdminOverview({ onNavigate }) {
  const { products, getProductById } = useProducts();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);
  const [barMode, setBarMode] = useState('revenue');
  const [goal, setGoal] = useState(readGoal);
  const [editingGoal, setEditingGoal] = useState(false);
  const navigate = useNavigate();

  const load = () => {
    setError(null);
    fetchAllOrders()
      .then(({ orders }) => setOrders(orders))
      .catch((err) => {
        // A 401 means the session is gone: send the admin to sign back in.
        if (err.status === 401) {
          navigate('/login', { replace: true, state: { from: '/admin' } });
          return;
        }
        setError(err.message || 'Could not load sales data.');
      });
  };

  useEffect(load, []);

  const stats = useMemo(() => (orders ? buildStats(orders, getProductById) : null), [orders, getProductById]);

  const saveGoal = (value) => {
    const v = Math.max(1, Math.round(Number(value) || 0));
    setGoal(v);
    setEditingGoal(false);
    try {
      localStorage.setItem(GOAL_KEY, String(v));
    } catch {
      /* private mode: keep for this visit only */
    }
  };

  if (error) {
    return (
      <p className="admin-error">
        {error}{' '}
        <button type="button" onClick={load}>
          Retry
        </button>
      </p>
    );
  }
  if (!stats) {
    return (
      <div className="ov-loading" role="status">
        <span className="ov-spinner" aria-hidden="true" />
        Loading your dashboard…
      </div>
    );
  }

  const { currency } = stats;
  const monthChange = pctChange(stats.thisMonth.revenue, stats.lastMonth.revenue);
  const ordersChange = pctChange(stats.thisMonth.orders, stats.lastMonth.orders);
  const goalPesewas = goal * 100;
  const goalPct = Math.min(100, Math.round((stats.thisMonth.revenue / goalPesewas) * 100));
  const dayOfMonth = new Date().getDate();
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const onTrack = stats.thisMonth.revenue / goalPesewas >= dayOfMonth / daysInMonth - 0.05;
  const barTotal = stats.months.reduce((s, m) => s + (barMode === 'revenue' ? m.revenue : m.orders), 0);
  const top = stats.top?.product;

  return (
    <div className="ov">
      {/* ---------------- left column ---------------- */}
      <section className="ov-col">
        <div className="ov-balance">
          <p className="ov-label">Total revenue</p>
          <p className="ov-hero">
            <CountUp value={stats.revenue} format={(v) => money(v, currency)} duration={1200} />
          </p>

          <div className="ov-kv">
            <span>
              Revenue
              <br />
              this month
            </span>
            <strong>
              <CountUp value={stats.thisMonth.revenue} format={(v) => money(v, currency)} />
            </strong>
            <Trend value={monthChange} />
          </div>
          <div className="ov-kv">
            <span>
              Orders
              <br />
              this month
            </span>
            <strong>
              <CountUp value={stats.thisMonth.orders} />
            </strong>
            <Trend value={ordersChange} />
          </div>
        </div>

        <div className="ov-card ov-card--bars">
          <div className="ov-card-head">
            <div className="ov-seg" role="tablist" aria-label="Chart shows">
              {['revenue', 'orders'].map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={barMode === m}
                  className={barMode === m ? 'is-on' : ''}
                  onClick={() => setBarMode(m)}
                >
                  {m === 'revenue' ? 'Revenue' : 'Orders'}
                </button>
              ))}
            </div>
            <span className="ov-pill">6 months</span>
          </div>
          <p className="ov-small">Total</p>
          <p className="ov-big">
            <CountUp
              value={barTotal}
              format={(v) => (barMode === 'revenue' ? `+${money(v, currency)}` : `${Math.round(v)} orders`)}
            />
          </p>
          <MonthBars months={stats.months} mode={barMode} currency={currency} />
        </div>

        <div className="ov-card ov-card--quick">
          <p className="ov-card-title">Quick actions</p>
          <div className="ov-quick">
            <button type="button" className="ov-quick-main" onClick={() => onNavigate?.('products')}>
              <span>Add or edit products</span>
              <span className="ov-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <button type="button" className="ov-quick-tile" onClick={() => onNavigate?.('orders')}>
              <strong>{stats.toFulfil}</strong>
              <span>to fulfil</span>
            </button>
            <button type="button" className="ov-quick-tile" onClick={() => onNavigate?.('orders')}>
              <strong>{stats.pending}</strong>
              <span>pending</span>
            </button>
          </div>
        </div>
      </section>

      {/* ---------------- middle column ---------------- */}
      <section className="ov-col ov-col--mid">
        <div className="ov-toolbar">
          <button type="button" className="ov-tool" onClick={() => onNavigate?.('products')}>
            + Add product
          </button>
          <span className="ov-tool ov-tool--static">{stats.rangeLabel}</span>
          <button type="button" className="ov-tool ov-tool--lime" onClick={() => exportCsv(orders, getProductById)}>
            Export report
            <span className="ov-tool-icon" aria-hidden="true">
              ↓
            </span>
          </button>
        </div>

        <div className="ov-card ov-card--chart">
          <div className="ov-chart-main">
            {top ? (
              <div className="ov-top-chip">
                <img src={cutoutImage(top.images?.[0], 120)} alt="" />
                <div>
                  <p>{top.name}</p>
                  <span>Best seller</span>
                </div>
                <strong>{stats.top.units} sold</strong>
              </div>
            ) : (
              <div className="ov-top-chip">
                <div>
                  <p>No best seller yet</p>
                  <span>Sales will show here</span>
                </div>
              </div>
            )}
            <DailyChart days={stats.days} currency={currency} />
          </div>

          <div className="ov-side-stats">
            <div>
              <strong className="is-lime">{stats.best ? money(stats.best.amount, currency) : 'None yet'}</strong>
              <span>Best day</span>
            </div>
            <div>
              <strong className="is-red">{stats.lowest ? money(stats.lowest.amount, currency) : 'None yet'}</strong>
              <span>Lowest day</span>
            </div>
            <div>
              <strong>
                <CountUp value={stats.units} />
              </strong>
              <span>Pieces sold</span>
            </div>
            <div>
              <strong>
                <CountUp value={stats.customers} />
              </strong>
              <span>Customers</span>
            </div>
          </div>
        </div>

        <div className="ov-mid-row">
          <div className="ov-card ov-card--stat">
            <div className="ov-stat-head">
              <p>
                Average
                <br />
                order
              </p>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 7h12l-1 13H7z" />
                <path d="M9 7a3 3 0 0 1 6 0" />
              </svg>
            </div>
            <p className="ov-stat-value">
              <CountUp value={stats.avgOrder} format={(v) => money(v, currency)} />
            </p>
          </div>

          <div className="ov-card ov-card--white">
            <div className="ov-stat-head">
              <p>
                Products
                <br />
                live
              </p>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v9l7 4" />
                <circle cx="12" cy="12" r="9" />
              </svg>
            </div>
            <p className="ov-stat-value">
              <CountUp value={products.length} />
            </p>
          </div>

          <div className="ov-card ov-card--goal">
            <p className="ov-goal-title">Monthly revenue goal</p>
            <p className="ov-goal-value">
              <CountUp value={stats.thisMonth.revenue} format={(v) => money(v, currency)} />
            </p>
            <span className={`ov-status ${onTrack ? 'is-on' : 'is-off'}`}>{onTrack ? 'On track' : 'Behind'}</span>
            <div className="ov-goal-bar" aria-label={`${goalPct}% of goal`}>
              <span style={{ width: `${goalPct}%` }} />
            </div>
            <div className="ov-goal-meta">
              <span>{goalPct}% reached</span>
              {editingGoal ? (
                <form
                  className="ov-goal-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveGoal(e.currentTarget.goal.value);
                  }}
                >
                  <input name="goal" type="number" min="1" defaultValue={goal} aria-label="Monthly goal in GHS" autoFocus />
                  <button type="submit">Save</button>
                </form>
              ) : (
                <button type="button" className="ov-goal-edit" onClick={() => setEditingGoal(true)}>
                  Target {formatPrice(goal, currency)} ✎
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- right column ---------------- */}
      <section className="ov-col">
        <div className="ov-recent-head">
          <h2>Recent orders</h2>
          <button type="button" className="ov-round" onClick={() => onNavigate?.('orders')} aria-label="See all orders">
            →
          </button>
        </div>

        <ul className="ov-recent">
          {stats.recent.length === 0 && <li className="ov-empty">No orders yet.</li>}
          {stats.recent.map((o, i) => {
            const ok = SALE_STATUSES.has(o.status);
            const first = getProductById(o.items?.[0]?.id);
            const extra = (o.items?.length || 0) - 1;
            return (
              <li key={o.reference} className="ov-recent-row" style={{ '--i': i }}>
                <span className={`ov-recent-icon is-${o.status}`} aria-hidden="true">
                  {o.status === 'cancelled' ? '×' : ok ? '✓' : '…'}
                </span>
                <div className="ov-recent-text">
                  <p>
                    {first?.name || 'Order'}
                    {extra > 0 ? ` +${extra}` : ''}
                  </p>
                  <span>
                    {o.customerName || o.email} · {timeAgo(o.createdAt)}
                  </span>
                </div>
                <strong className={o.status === 'cancelled' ? 'is-red' : ''}>
                  {o.status === 'cancelled' ? '−' : '+'}
                  {money(o.amount, o.currency)}
                </strong>
              </li>
            );
          })}
        </ul>

        <div className="ov-card ov-card--white ov-card--gauge">
          <p className="ov-gauge-title">
            Sales by category
            <br />
            <span>{stats.categoriesScope}</span>
          </p>
          {stats.categories.length ? (
            <>
              <CategoryGauge categories={stats.categories} />
              <ul className="ov-legend">
                {stats.categories.slice(0, 5).map(([name, n], i) => (
                  <li key={name}>
                    <i style={{ background: DONUT_COLORS[i] }} />
                    {name} <b>{n}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="ov-empty ov-empty--dark">Category split appears after your first sale.</p>
          )}
        </div>
      </section>
    </div>
  );
}
