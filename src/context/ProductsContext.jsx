import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../utils/api';

const ProductsContext = createContext(null);

// The last catalog this browser saw, so the shop shows products instantly
// (even while the API is waking up) and refreshes them in the background.
const CACHE_KEY = 'zevon_products_v1';

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    return Array.isArray(cached?.products) && cached.products.length ? cached.products : null;
  } catch {
    return null;
  }
}

function writeCache(products) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), products }));
  } catch {
    /* storage full or blocked: the shop still works, just without the head start */
  }
}

/**
 * Product catalog now lives in the database (admin-editable) instead of the
 * static src/data/products.js file — that file only still exists as the
 * one-time seed the server loads on first boot. Every page reads from here.
 */
export function ProductsProvider({ children }) {
  const [products, setProducts] = useState(() => readCache() || []);
  // only "loading" when there's nothing to show yet
  const [isLoading, setIsLoading] = useState(() => !readCache());
  const [error, setError] = useState(null);

  // The live API (Render free plan) sleeps when idle and can take 20+
  // seconds to wake, and the first request sometimes fails while it does.
  // Retry a few times before showing an error.
  const reload = async () => {
    const haveSomething = Boolean(readCache());
    if (!haveSomething) setIsLoading(true);
    const delays = [0, 2000, 5000, 10000];
    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt]) await new Promise((r) => setTimeout(r, delays[attempt]));
      try {
        const { products } = await apiRequest('/api/products');
        setProducts(products);
        writeCache(products);
        setError(null);
        setIsLoading(false);
        return;
      } catch (err) {
        // with a cached catalog on screen, a slow API isn't worth an error
        if (attempt === delays.length - 1 && !haveSomething) setError(err.message || 'Could not load products.');
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(
    () => ({
      products,
      isLoading,
      error,
      reload,
      // old ZÉVON links (/product/zevon-…) still find the renamed product
      getProductBySlug: (slug) =>
        products.find((p) => p.slug === slug) || products.find((p) => slug === `zevon-${p.slug}`),
      getProductById: (id) => products.find((p) => p.id === id),
      getProductsByCategory: (category) =>
        !category || category === 'All' ? products : products.filter((p) => p.category === category),
      getCategories: () => ['All', ...new Set(products.map((p) => p.category))],
      getRelatedProducts: (product, limit = 3) =>
        products.filter((p) => p.id !== product.id && p.category === product.category).slice(0, limit),
    }),
    [products, isLoading, error]
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts must be used within a ProductsProvider');
  return ctx;
}
