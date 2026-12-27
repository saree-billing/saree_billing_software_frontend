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
export function GlobalApiLoader() {
  const loading = useSyncExternalStore(subscribeToApiLoading, isApiLoading, () => false)

  if (!loading) return null

  return (
    <div className="global-api-loader" role="status" aria-live="polite" aria-label="Loading">
      <div className="global-api-loader__content">
        <LoaderAnimation />
        <span>Loading…</span>
      </div>
    </div>
  )
}
