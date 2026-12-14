// A small in-memory cache for the answers of Cost Management, which allows only a few questions a minute.
// Each answer is kept for an hour. Two people asking the same thing at once share one call. When a fresh call
// fails (for example "too many requests") and an older answer is still held, the older answer is shown,
// marked as such, rather than an error.

export interface Cached<T> { value: T; at: number; stale: boolean }

export class TtlCache<T> {
  private store = new Map<string, { value: T; at: number }>()
  private inflight = new Map<string, Promise<Cached<T>>>()

  constructor(private ttlMs: number, private now: () => number = Date.now, private maxEntries = 200) {}

  get(key: string): Cached<T> | undefined {
    const e = this.store.get(key)
    if (!e) return undefined
    return { value: e.value, at: e.at, stale: this.now() - e.at > this.ttlMs }
  }

  set(key: string, value: T): void {
    this.store.delete(key)
    this.store.set(key, { value, at: this.now() })
    while (this.store.size > this.maxEntries) this.store.delete(this.store.keys().next().value as string)
  }

  clear(): void { this.store.clear(); this.inflight.clear() }

  /** The held answer if still fresh (and `force` is not set), else a new one from `load`. */
  async getOrLoad(key: string, load: () => Promise<T>, force = false): Promise<Cached<T>> {
    const held = this.get(key)
    if (held && !held.stale && !force) return held
    const running = this.inflight.get(key)
    if (running) return running
    const p = (async () => {
      try {
        const value = await load()
        this.set(key, value)
        return { value, at: this.now(), stale: false }
      } catch (e) {
        if (held) return { ...held, stale: true }
        throw e
      } finally {
        this.inflight.delete(key)
      }
    })()
    this.inflight.set(key, p)
    return p
  }
}

export const HOUR = 60 * 60 * 1000
