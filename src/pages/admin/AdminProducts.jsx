import { useMemo, useState } from 'react';
import { useProducts } from '../../context/ProductsContext';
import { cutoutImage, formatPrice } from '../../utils/helpers';
import { deleteProduct } from '../../utils/adminApi';
import ProductForm from './ProductForm';
import { CountUp } from './adminMotion';
import './AdminProducts.css';

const VIEW_KEY = 'zevon_admin_products_view';
const GENDER_LABEL = { men: 'Men', women: 'Women', unisex: 'Unisex' };

const SORTS = {
  newest: (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''),
  name: (a, b) => a.name.localeCompare(b.name),
  priceLow: (a, b) => a.price - b.price,
  priceHigh: (a, b) => b.price - a.price,
};

const hasPhoto = (p) => Boolean(p.images?.[0]) && p.images[0].includes('res.cloudinary.com');

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export default function AdminProducts() {
  const { products, getCategories, isLoading, error: loadError, reload } = useProducts();
  const [editing, setEditing] = useState(null); // null = list view, 'new' = create, product = edit
  const [error, setError] = useState(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [view, setView] = useState(readView);
  const [deletingId, setDeletingId] = useState(null);

  const categories = useMemo(() => getCategories(), [getCategories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => activeCategory === 'All' || p.category === activeCategory)
      .filter((p) => !q || [p.name, p.category, p.description].join(' ').toLowerCase().includes(q))
      .sort(SORTS[sort]);
  }, [products, activeCategory, query, sort]);

  const stats = useMemo(
    () => ({
      total: products.length,
      women: products.filter((p) => p.gender === 'women' || p.gender === 'unisex').length,
      men: products.filter((p) => (p.gender || 'men') === 'men' || p.gender === 'unisex').length,
      limited: products.filter((p) => p.isLimited).length,
      noPhoto: products.filter((p) => !hasPhoto(p)).length,
    }),
    [products]
  );

  const changeView = (v) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const handleSaved = () => {
    setEditing(null);
    reload();
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete "${product.name}"? This can't be undone.`)) return;
    setDeletingId(product.id);
    try {
      await deleteProduct(product.id);
      await reload();
    } catch (err) {
      setError(err.message || 'Could not delete product.');
    } finally {
      setDeletingId(null);
    }
  };

  if (editing) {
    return (
      <div className="prd-form-wrap">
        <ProductForm
          product={editing === 'new' ? null : editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      </div>
    );
  }

  const statCards = [
    { label: 'Products', value: stats.total },
    { label: 'For women', value: stats.women },
    { label: 'For men', value: stats.men },
    { label: 'Limited edition', value: stats.limited },
    { label: 'Need a photo', value: stats.noPhoto, warn: stats.noPhoto > 0 },
  ];

  return (
    <div className="prd">
      <div className="prd-head">
        <div className="prd-stats">
          {statCards.map((s, i) => (
            <div key={s.label} className={`prd-stat ${s.warn ? 'is-warn' : ''}`} style={{ '--i': i }}>
              <span>{s.label}</span>
              <strong>
                <CountUp value={s.value} />
              </strong>
            </div>
          ))}
        </div>
        <button type="button" className="prd-add" onClick={() => setEditing('new')}>
          <span className="prd-add-plus" aria-hidden="true">
            +
          </span>
          Add product
        </button>
      </div>

      <div className="prd-toolbar">
        <label className="prd-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            placeholder="Search products"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search products"
          />
        </label>

        <label className="prd-sort">
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
            <option value="newest">Newest</option>
            <option value="name">Name A to Z</option>
            <option value="priceLow">Price: low to high</option>
            <option value="priceHigh">Price: high to low</option>
          </select>
        </label>

        <div className="prd-view" role="tablist" aria-label="Layout">
          {['grid', 'list'].map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              aria-label={v === 'grid' ? 'Grid view' : 'List view'}
              className={view === v ? 'is-on' : ''}
              onClick={() => changeView(v)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {v === 'grid' ? (
                  <>
                    <rect x="4" y="4" width="7" height="7" rx="2" />
                    <rect x="13" y="4" width="7" height="7" rx="2" />
                    <rect x="4" y="13" width="7" height="7" rx="2" />
                    <rect x="13" y="13" width="7" height="7" rx="2" />
                  </>
                ) : (
                  <path d="M5 7h14M5 12h14M5 17h14" />
                )}
              </svg>
            </button>
          ))}
        </div>
      </div>

      <div className="prd-chips" role="tablist" aria-label="Filter by category">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={activeCategory === category}
            className={`prd-chip ${activeCategory === category ? 'is-on' : ''}`}
            onClick={() => setActiveCategory(category)}
          >
            {category}
            <span>
              {category === 'All' ? products.length : products.filter((p) => p.category === category).length}
            </span>
          </button>
        ))}
      </div>

      {error && <p className="admin-error">{error}</p>}

      {loadError ? (
        <p className="admin-error">
          {loadError}{' '}
          <button type="button" onClick={reload}>
            Retry
          </button>
        </p>
      ) : isLoading && products.length === 0 ? (
        <div className="prd-loading" role="status">
          <span className="ord-spinner" aria-hidden="true" />
          Loading products…
        </div>
      ) : visible.length === 0 ? (
        <div className="ord-empty">
          <p>{products.length === 0 ? 'No products yet.' : 'No products match.'}</p>
          {products.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          ) : (
            <button type="button" onClick={() => setEditing('new')}>
              Add your first product
            </button>
          )}
        </div>
      ) : (
        <ul className={`prd-items prd-items--${view}`} key={`${view}-${activeCategory}-${sort}`}>
          {visible.map((p, i) => {
            const photo = hasPhoto(p);
            return (
              <li
                key={p.id}
                className={`prd-card ${deletingId === p.id ? 'is-deleting' : ''}`}
                style={{ '--i': Math.min(i, 14) }}
              >
                <div className="prd-media">
                  {photo ? (
                    <img src={cutoutImage(p.images[0], view === 'grid' ? 500 : 160)} alt="" loading="lazy" decoding="async" />
                  ) : (
                    <span className="prd-nophoto">No photo yet</span>
                  )}
                  <div className="prd-badges">
                    {p.isNew && <span className="prd-badge is-new">New</span>}
                    {p.isLimited && <span className="prd-badge is-limited">Limited</span>}
                    {!photo && <span className="prd-badge is-warn">Needs photo</span>}
                  </div>
                </div>

                <div className="prd-info">
                  <p className="prd-name">{p.name}</p>
                  <p className="prd-meta">
                    <span>{p.category}</span>
                    <span className="prd-dot" aria-hidden="true" />
                    <span>{GENDER_LABEL[p.gender] || 'Men'}</span>
                  </p>
                  {view === 'list' && <p className="prd-desc">{p.description}</p>}
                  <p className="prd-variants">
                    {p.sizes?.length ? `${p.sizes.length} size${p.sizes.length > 1 ? 's' : ''}` : 'One size'} ·{' '}
                    {p.colors?.length ? `${p.colors.length} colour${p.colors.length > 1 ? 's' : ''}` : 'No colours'}
                  </p>
                </div>

                <strong className="prd-price">{formatPrice(p.price, p.currency)}</strong>

                <div className="prd-actions">
                  <button type="button" className="prd-edit" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="prd-delete"
                    onClick={() => handleDelete(p)}
                    disabled={deletingId === p.id}
                    aria-label={`Delete ${p.name}`}
                  >
                    {deletingId === p.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
