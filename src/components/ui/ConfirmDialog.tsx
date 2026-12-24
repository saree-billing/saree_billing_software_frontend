import type { ReactNode } from 'react'
import { AlertCircleIcon, AlertTriangleIcon, CheckCircleIcon } from '../icons'
import { Button } from './Button'
import { Modal } from './Modal'

export interface ConfirmDialogProps {
  title: string
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  loading?: boolean
  loadingLabel?: string
  error?: string
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  loading = false,
  loadingLabel = 'Working…',
  error,
  tone = 'danger',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      closeDisabled={loading}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading} loadingLabel={loadingLabel}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="confirm-dialog">
        <span className={`confirm-dialog__icon confirm-dialog__icon--${tone}`} aria-hidden="true">
          {tone === 'danger' ? <AlertTriangleIcon size={22} /> : <CheckCircleIcon size={22} />}
        </span>
        <div className="stack confirm-dialog__body">
          <div className="section-text">{description}</div>
          {error ? (
            <p className="field__error" role="alert">
              <AlertCircleIcon size={14} />
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
