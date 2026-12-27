import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import lottie from 'lottie-web'
import clothesAnimation from '../../assets/clothes.json'
import { getApiLoadingCount, getApiLoadingLabel, subscribeToApiLoading } from '../../lib/api-loading'
import './GlobalApiLoader.css'

function LoaderAnimation() {
  const animationRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!animationRef.current) return
    const animation = lottie.loadAnimation({
      container: animationRef.current,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: clothesAnimation,
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
    })
    return () => animation.destroy()
  }, [])

  return <div ref={animationRef} className="global-api-loader__animation" aria-hidden="true" />
}

/** Covers the app while one or more API requests are in flight. */
export function FullScreenLoader({ label = 'Loading…' }: { label?: string }) {
  const [dotCount, setDotCount] = useState(1)
  const message = label.replace(/(?:…|\.\.\.)$/, '')

  useEffect(() => {
    const timer = window.setInterval(() => setDotCount((count) => (count % 3) + 1), 500)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="global-api-loader" role="status" aria-live="polite" aria-label={message}>
      <div className="global-api-loader__content">
        <LoaderAnimation />
        <span className="global-api-loader__label">{message}<span className="global-api-loader__dots" aria-hidden="true">{'.'.repeat(dotCount)}</span></span>
      </div>
    </div>
  )
}

export function GlobalApiLoader() {
  const requestCount = useSyncExternalStore(subscribeToApiLoading, getApiLoadingCount, () => 0)
  return requestCount > 0 ? <FullScreenLoader label={getApiLoadingLabel()} /> : null
}
