/**
 * Browser-side API response cache (stale-while-revalidate).
 *
 * GET responses are stored in localStorage for one day so revisiting a page can
 * paint the last known data immediately while the API is called again for fresh
 * data. Every successful GET refreshes the entry for another day, and explicit
 * sign-out clears the cache.
 */

const PREFIX = 'saree-bms:api-cache:v1:'
const MAX_ENTRIES = 80
const MAX_ENTRY_CHARS = 600_000
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000

export interface CachedRequest<T> {
  data: T
  meta?: unknown
  savedAt: number
}

const memory = new Map<string, CachedRequest<unknown> | null>()

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function storageKey(path: string): string {
  return `${PREFIX}${path}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function pruneOldest(store: Storage, keepPath: string, count: number): boolean {
  const keepKey = storageKey(keepPath)
  const entries: Array<{ key: string; savedAt: number }> = []
  for (let index = 0; index < store.length; index += 1) {
    const key = store.key(index)
    if (!key || !key.startsWith(PREFIX) || key === keepKey) continue
    const raw = store.getItem(key)
    let savedAt = 0
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw)
        if (isRecord(parsed) && typeof parsed.savedAt === 'number') savedAt = parsed.savedAt
      } catch {
        // Corrupt entry: treat as oldest and remove it.
      }
    }
    entries.push({ key, savedAt })
  }
  if (entries.length === 0) return false
  entries.sort((a, b) => a.savedAt - b.savedAt)
  const removeCount = Math.min(entries.length, Math.max(1, count))
  for (let index = 0; index < removeCount; index += 1) {
    const key = entries[index].key
    store.removeItem(key)
    memory.delete(key.slice(PREFIX.length))
  }
  return true
}

function enforceEntryLimit(store: Storage, keepPath: string): void {
  let count = 0
  for (let index = 0; index < store.length; index += 1) {
    const key = store.key(index)
    if (key?.startsWith(PREFIX)) count += 1
  }
  if (count >= MAX_ENTRIES) {
    pruneOldest(store, keepPath, count - MAX_ENTRIES + 1)
  }
}

function isExpired(savedAt: number): boolean {
  return !Number.isFinite(savedAt) || Date.now() - savedAt >= CACHE_TTL_MS
}

export function readCachedRequest<T>(path: string): CachedRequest<T> | null {
  if (memory.has(path)) {
    const cached = memory.get(path) as CachedRequest<T> | null
    if (!cached) return null
    if (!isExpired(cached.savedAt)) return cached
    memory.delete(path)
    const store = getStorage()
    if (store) {
      try {
        store.removeItem(storageKey(path))
      } catch {
        // Ignore storage access errors.
      }
    }
    return null
  }
  const store = getStorage()
  if (!store) {
    memory.set(path, null)
    return null
  }
  try {
    const raw = store.getItem(storageKey(path))
    if (!raw) {
      memory.set(path, null)
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed) ||
      !('data' in parsed) ||
      typeof parsed.savedAt !== 'number' ||
      isExpired(parsed.savedAt)
    ) {
      store.removeItem(storageKey(path))
      memory.set(path, null)
      return null
    }
    const entry: CachedRequest<T> = {
      data: parsed.data as T,
      meta: parsed.meta,
      savedAt: parsed.savedAt,
    }
    memory.set(path, entry as CachedRequest<unknown>)
    return entry
  } catch {
    memory.set(path, null)
    return null
  }
}

export function writeCachedRequest<T>(
  path: string,
  payload: { data: T; meta?: unknown },
): void {
  let serialized: string
  try {
    serialized = JSON.stringify({
      data: payload.data,
      meta: payload.meta,
      savedAt: Date.now(),
    } satisfies CachedRequest<T>)
  } catch {
    return
  }
  if (!serialized || serialized.length > MAX_ENTRY_CHARS) {
    removeCachedRequest(path)
    return
  }
  const entry: CachedRequest<T> = {
    data: payload.data,
    meta: payload.meta,
    savedAt: Date.now(),
  }
  memory.set(path, entry as CachedRequest<unknown>)

  const store = getStorage()
  if (!store) return
  const key = storageKey(path)

  try {
    enforceEntryLimit(store, path)
    store.setItem(key, serialized)
    return
  } catch {
    // Likely storage quota exceeded: prune the oldest cached responses and retry.
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!pruneOldest(store, path, Math.max(4, Math.ceil(MAX_ENTRIES / 4)))) break
    try {
      store.setItem(key, serialized)
      return
    } catch {
      // Keep pruning while there are entries left to remove.
    }
  }
}

export function removeCachedRequest(path: string): void {
  memory.delete(path)
  const store = getStorage()
  if (!store) return
  try {
    store.removeItem(storageKey(path))
  } catch {
    // Ignore storage access errors.
  }
}

export function clearRequestCache(): void {
  memory.clear()
  const store = getStorage()
  if (!store) return
  try {
    const keys: string[] = []
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index)
      if (key?.startsWith(PREFIX)) keys.push(key)
    }
    for (const key of keys) store.removeItem(key)
  } catch {
    // Ignore storage access errors.
  }
}
