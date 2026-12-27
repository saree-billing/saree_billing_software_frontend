type LoadingListener = () => void

let activeRequestCount = 0
const listeners = new Set<LoadingListener>()

function notify(): void {
  listeners.forEach((listener) => listener())
}

/** Starts the app-wide API loading state and returns its matching cleanup. */
export function beginApiLoading(): () => void {
  activeRequestCount += 1
  notify()

  let complete = false
  return () => {
    if (complete) return
    complete = true
    activeRequestCount = Math.max(0, activeRequestCount - 1)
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
