import { useMemo } from 'react';
import ProductCard from '../components/ProductCard';
import { useProducts } from '../context/ProductsContext';
import { LoadErrorState, LoadingState } from '../components/LoadState/LoadState';
import './Collection.css';
import './LimitedEditionPage.css';

/** Every product marked "Limited Edition" in the admin. */
export default function LimitedEditionPage() {
  const { products, isLoading, error: loadError, reload } = useProducts();
  const limited = useMemo(() => products.filter((p) => p.isLimited), [products]);

  return (
    <div className="collection-page limited-edition-page">
      <header className="collection-header">
        <p className="eyebrow">Small runs</p>
        <h1 className="serif">Limited Edition</h1>
        <p className="collection-header-sub">
          Made in small numbers. When a piece sells out, it may not come back.
        </p>
      </header>

      <div className="collection-grid">
        {limited.map((product, i) => (
          <div key={product.id} className="collection-grid-item" style={{ '--i': i }}>
            <ProductCard product={product} />
          </div>
        ))}
      </div>

      {isLoading && products.length === 0 && <LoadingState />}
      {!isLoading && loadError && products.length === 0 && <LoadErrorState onRetry={reload} />}
      {!isLoading && !loadError && limited.length === 0 && (
        <p className="collection-empty">No limited edition pieces right now. Check back soon.</p>
      )}
    </div>
  );
}
