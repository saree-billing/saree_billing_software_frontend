import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { AlertCircleIcon, AlertTriangleIcon, BoxIcon, CheckCircleIcon, CloseIcon, InfoIcon } from '../icons'
import { Button } from './Button'

export function LoadingState({
  label = 'Loading…',
  description,
}: {
  label?: string
  description?: string
}) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <span className="spinner spinner--lg" aria-hidden="true" />
      <p className="state__title">{label}</p>
      {description ? <p className="state__text">{description}</p> : null}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
}: {
  title?: string
  message: string
  onRetry?: () => void
  retryLabel?: string
}) {
  return (
    <div className="state" role="alert">
      <span className="state__icon state__icon--danger" aria-hidden="true">
        <AlertTriangleIcon size={22} />
      </span>
      <p className="state__title">{title}</p>
      <p className="state__text">{message}</p>
      {onRetry ? (
        <div className="state__actions">
          <Button variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="state">
      <span className="state__icon" aria-hidden="true">
        {icon ?? <BoxIcon size={22} />}
      </span>
      <p className="state__title">{title}</p>
      <p className="state__text">{description}</p>
      {action ? <div className="state__actions">{action}</div> : null}
    </div>
  )
}

export type AlertTone = 'success' | 'error' | 'info'

export function Alert({
  tone,
  title,
  children,
  onDismiss,
}: {
  tone: AlertTone
  title?: string
  children: ReactNode
  onDismiss?: () => void
}) {
  const Icon =
    tone === 'success' ? CheckCircleIcon : tone === 'error' ? AlertCircleIcon : InfoIcon

  return (
    <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="alert__icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="alert__body">
        {title ? <strong className="alert__title">{title}</strong> : null}
        {children}
      </div>
      {onDismiss ? (
        <button
          type="button"
          className="alert__dismiss"
          aria-label="Dismiss message"
          onClick={onDismiss}
        >
          <CloseIcon size={16} />
        </button>
      ) : null}
    </div>
  )
}

/** Floating feedback for form actions that should not change the page layout. */
export function Toast({
  tone,
  children,
  onDismiss,
  duration,
}: {
  tone: AlertTone
  children: ReactNode
  onDismiss: () => void
  duration?: number
}) {
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss
  const timeout = duration ?? (tone === 'error' ? 7000 : 5000)
  useEffect(() => {
    const timer = window.setTimeout(() => dismissRef.current(), timeout)
    return () => window.clearTimeout(timer)
  }, [timeout])
  const Icon = tone === 'success' ? CheckCircleIcon : tone === 'error' ? AlertCircleIcon : InfoIcon
  return <div className={`toast toast--${tone}`} role={tone === 'error' ? 'alert' : 'status'}><span className="toast__icon" aria-hidden="true"><Icon size={19} /></span><span className="toast__message">{children}</span><button type="button" className="toast__dismiss" aria-label="Dismiss message" onClick={onDismiss}><CloseIcon size={16} /></button></div>
}
