import { useEffect, useRef, useSyncExternalStore } from 'react'
import lottie from 'lottie-web'
import clothesAnimation from '../../assets/clothes.json'
import { isApiLoading, subscribeToApiLoading } from '../../lib/api-loading'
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
  return (
    <div className="global-api-loader" role="status" aria-live="polite" aria-label="Loading">
      <div className="global-api-loader__content">
        <LoaderAnimation />
        <span>{label}</span>
      </div>
    </div>
  )
}

export function GlobalApiLoader() {
  const loading = useSyncExternalStore(subscribeToApiLoading, isApiLoading, () => false)
  return loading ? <FullScreenLoader /> : null
}
