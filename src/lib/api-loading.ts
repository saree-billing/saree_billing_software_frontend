type LoadingListener = () => void

let activeRequestCount = 0
const listeners = new Set<LoadingListener>()
const activeLabels = new Map<number, string>()
let nextRequestId = 0

function notify(): void {
  listeners.forEach((listener) => listener())
}

/** Starts the app-wide API loading state and returns its matching cleanup. */
export function beginApiLoading(label = 'Loading…'): () => void {
  const requestId = ++nextRequestId
  activeRequestCount += 1
  activeLabels.set(requestId, label)
  notify()

  let complete = false
  return () => {
    if (complete) return
    complete = true
    activeRequestCount = Math.max(0, activeRequestCount - 1)
    activeLabels.delete(requestId)
    notify()
  }
}

export function subscribeToApiLoading(listener: LoadingListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isApiLoading(): boolean {
  return activeRequestCount > 0
}

export function getApiLoadingCount(): number {
  return activeRequestCount
}

export function getApiLoadingLabel(): string {
  const labels = [...activeLabels.values()]
  return labels.at(-1) ?? 'Loading…'
}
