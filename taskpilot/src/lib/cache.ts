/**
 * Lightweight in-process cache with TTL. Used to track live task progress and the
 * "today" summary without hitting Postgres on every read. The interface is
 * deliberately Redis-shaped (get/set/del) so it can be swapped for a Redis client
 * later by setting REDIS_URL and replacing the implementation here — no call sites
 * change.
 */
type Entry = { value: unknown; expires: number };

class MemoryCache {
  private store = new Map<string, Entry>();

  get<T>(key: string): T | null {
    const hit = this.store.get(key);
    if (!hit) return null;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return hit.value as T;
  }

  set<T>(key: string, value: T, ttlSeconds = 60): void {
    this.store.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
  }

  del(key: string): void {
    this.store.delete(key);
  }

  /** Invalidate every key under a namespace, e.g. delByPrefix(`today:${userId}`). */
  delByPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }

  async wrap<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) return cached;
    const fresh = await loader();
    this.set(key, fresh, ttlSeconds);
    return fresh;
  }
}

// Survive hot reloads in dev.
const globalForCache = globalThis as unknown as { taskCache?: MemoryCache };
export const cache = globalForCache.taskCache ?? new MemoryCache();
if (process.env.NODE_ENV !== "production") globalForCache.taskCache = cache;

/** Call after any write that affects a user's tasks so cached views refresh. */
export function invalidateUser(userId: string): void {
  cache.delByPrefix(`today:${userId}`);
  cache.delByPrefix(`tasks:${userId}`);
}
