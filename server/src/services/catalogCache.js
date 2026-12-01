// Tiny in-memory cache for the public catalog. GET /api/products used to hit
// the database twice per request (product list + a full scan of paid orders
// for stock counts), which capped throughput and timed out under load. A few
// seconds of caching — plus request de-duplication while a refresh is in
// flight — absorbs traffic spikes, and any write that changes the catalog or
// stock clears it immediately so nothing goes stale.
const TTL_MS = 5000;
const entries = new Map(); // key -> { value, expires, pending }

export async function cached(key, load) {
  const now = Date.now();
  const entry = entries.get(key);
  if (entry?.value !== undefined && entry.expires > now) return entry.value;
  if (entry?.pending) return entry.pending;

  const pending = load()
    .then((value) => {
      entries.set(key, { value, expires: Date.now() + TTL_MS });
      return value;
    })
    .catch((err) => {
      entries.delete(key);
      throw err;
    });
  entries.set(key, { ...entry, pending });
  return pending;
}

export function invalidateCatalogCache() {
  entries.clear();
}
