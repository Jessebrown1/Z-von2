import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { useProducts } from '../context/ProductsContext';
import { LoadErrorState, LoadingState } from '../components/LoadState/LoadState';
import './Collection.css';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

// Who's shopping. Unisex pieces show up under both Women and Men.
const DEPARTMENTS = [
  {
    value: 'all',
    label: 'All',
    title: 'The Collection',
    sub: 'Every piece, for everyone.',
  },
  {
    value: 'women',
    label: 'Women',
    title: 'Women',
    sub: 'Dresses, tops, sets and everyday staples.',
    empty: "Our women's collection is on its way. Check back soon.",
  },
  {
    value: 'men',
    label: 'Men',
    title: 'Men',
    sub: 'Hoodies, tees, bottoms, outerwear and accessories.',
    empty: 'No pieces here yet. Check back soon.',
  },
];

function matchesDepartment(product, department) {
  if (department === 'all') return true;
  const gender = product.gender || 'men';
  return gender === department || gender === 'unisex';
}

export default function Collection() {
  const { products: allProducts, isLoading, error: loadError, reload } = useProducts();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('for');
  const department = DEPARTMENTS.find((d) => d.value === requested) || DEPARTMENTS[0];

  const [activeCategory, setActiveCategory] = useState('All');
  const [sortOrder, setSortOrder] = useState('featured');

  // A category that exists for Men may not exist for Women, so start fresh.
  useEffect(() => setActiveCategory('All'), [department.value]);

  const departmentProducts = useMemo(
    () => allProducts.filter((p) => matchesDepartment(p, department.value)),
    [allProducts, department.value]
  );

  const categories = useMemo(
    () => ['All', ...new Set(departmentProducts.map((p) => p.category))],
    [departmentProducts]
  );

  const products = useMemo(() => {
    const inCategory =
      activeCategory === 'All' ? departmentProducts : departmentProducts.filter((p) => p.category === activeCategory);
    if (sortOrder === 'featured') return inCategory;
    return [...inCategory].sort((a, b) => (sortOrder === 'price-asc' ? a.price - b.price : b.price - a.price));
  }, [departmentProducts, activeCategory, sortOrder]);

  const chooseDepartment = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('for');
    else next.set('for', value);
    setSearchParams(next, { replace: true });
  };

  // Changes whenever the visible set changes, so the grid replays its
  // staggered entrance and the pieces visibly "rearrange".
  const gridKey = `${department.value}-${activeCategory}-${sortOrder}`;

  const emptyMessage =
    departmentProducts.length === 0 ? department.empty || 'No pieces yet.' : 'No pieces in this category yet.';

  return (
    <div className="collection-page">
      <header className={`collection-header ${department.value === 'women' ? 'collection-header--banner' : ''}`}>
        {department.value === 'women' && (
          <picture className="collection-banner-photo" aria-hidden="true">
            <source type="image/webp" srcSet="/brand/her-1080.webp 1080w, /brand/her-1200.webp 1200w, /brand/her-640.webp 640w" sizes="100vw" />
            <img src="/brand/her-1080.jpg" alt="" decoding="async" fetchPriority="high" />
          </picture>
        )}
        <div className="collection-header-text">
          <p className="eyebrow">Shop</p>
          <h1 className="serif">{department.title}</h1>
          <p className="collection-header-sub" key={department.value}>
            {department.sub}
          </p>
        </div>
      </header>

      <div className="collection-departments" role="tablist" aria-label="Shop for">
        {DEPARTMENTS.map((d) => (
          <button
            key={d.value}
            type="button"
            role="tab"
            aria-selected={department.value === d.value}
            className={`collection-department ${department.value === d.value ? 'is-active' : ''}`}
            onClick={() => chooseDepartment(d.value)}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="collection-controls">
        <div className="collection-filters" role="tablist" aria-label="Filter by category">
          {categories.length > 1 &&
            categories.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={activeCategory === category}
                className={`collection-filter ${activeCategory === category ? 'is-active' : ''}`}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
        </div>

        <label className="collection-sort">
          <span>Sort</span>
          <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} aria-label="Sort by price">
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="collection-grid" key={gridKey}>
        {products.map((product, i) => (
          <div key={product.id} className="collection-grid-item" style={{ '--i': i }}>
            <ProductCard product={product} />
          </div>
        ))}
      </div>

      {isLoading && allProducts.length === 0 && <LoadingState />}
      {!isLoading && loadError && allProducts.length === 0 && <LoadErrorState onRetry={reload} />}
      {!isLoading && !loadError && products.length === 0 && <p className="collection-empty">{emptyMessage}</p>}
    </div>
  );
}
