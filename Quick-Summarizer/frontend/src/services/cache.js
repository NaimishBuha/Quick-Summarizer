// Simple in-memory cache for GET requests with a short TTL. Scoped to a
// single page session (cleared on full reload) — this is intentional;
// the goal is just to avoid redundant calls when a user bounces between
// pages quickly (e.g. Dashboard -> History -> Dashboard), not to serve
// stale data indefinitely.

const cache = new Map()

/**
 * Returns a cached value for `key` if it exists and hasn't expired,
 * otherwise calls `fetcher`, caches the result, and returns it.
 */
export async function withCache(key, fetcher, ttlMs = 30_000) {
  const cached = cache.get(key)
  if (cached && Date.now() - cached.timestamp < ttlMs) {
    return cached.value
  }
  const value = await fetcher()
  cache.set(key, { value, timestamp: Date.now() })
  return value
}

/** Invalidate a specific cache key — call after a mutation that would make
 * the cached value stale (e.g. after creating/deleting a summary). */
export function invalidateCache(key) {
  cache.delete(key)
}

export function clearCache() {
  cache.clear()
}
