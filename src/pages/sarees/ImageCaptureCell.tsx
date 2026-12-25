import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Modal } from '../../components/ui/Modal'
import { CameraIcon } from './sarees-icons'
import type { ImageValue } from './sarees-types'

export interface ImageCaptureCellProps {
  /** id + label for the hidden file input (kept associated for a11y). */
  id: string
  label: string
  value: ImageValue | null
  onChange: (value: ImageValue | null) => void
}

/**
 * Image capture and local preview before the entry is saved.
 *
 * - Drag & drop or `Select Image` reads a local file into an object URL.
 * - `Capture` opens the camera via getUserMedia when the browser supports it,
 *   otherwise it falls back to the file picker (same as `Select Image`).
 * The chosen image is shown as a thumbnail with a Clear control; the object URL
 * is revoked whenever it is replaced or cleared.
 */
export function ImageCaptureCell({ id, label, value, onChange }: ImageCaptureCellProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const commitFile = (file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    if (value) URL.revokeObjectURL(value.url)
    onChange({ url: URL.createObjectURL(file), name: file.name })
  }

  const clear = () => {
    if (value) URL.revokeObjectURL(value.url)
    onChange(null)
  }

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    commitFile(event.target.files?.[0])
    event.target.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    commitFile(event.dataTransfer.files?.[0])
  }

  const handleCapture = () => {
    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
    if (media && typeof media.getUserMedia === 'function') {
      setCameraOpen(true)
      return
    }
    // No camera API — fall back to choosing an existing image file.
    fileInputRef.current?.click()
  }

  return (
    <div className={value ? 'sarees-capture' : 'sarees-capture sarees-capture--empty'}>
      {value ? (
        <div className="sarees-capture__preview">
          <img src={value.url} alt="" className="sarees-capture__thumb" />
          <span className="sarees-capture__name" title={value.name}>
            {value.name}
          </span>
          <button type="button" className="sarees-capture__clear" onClick={() => setConfirmClear(true)}>
            Clear
          </button>
        </div>
      ) : (
        <div
          className={['sarees-drop', dragging ? 'sarees-drop--over' : ''].filter(Boolean).join(' ')}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <p className="sarees-drop__text">Drag &amp; Drop Image Here</p>
        </div>
      )}

      <div className="sarees-capture__actions">
        <Button type="button" size="sm" className="sarees-btn--capture" onClick={handleCapture}>
          <CameraIcon size={15} />
          Capture
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="sarees-btn--select"
          onClick={() => fileInputRef.current?.click()}
        >
          Select Image
        </Button>
      </div>

      <input
        id={id}
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sarees-visually-hidden"
        aria-label={label}
        onChange={handleFileInput}
      />

      {cameraOpen ? (
        <CameraModal
          onClose={() => setCameraOpen(false)}
          onCapture={(captured) => {
            if (value) URL.revokeObjectURL(value.url)
            onChange(captured)
            setCameraOpen(false)
          }}
        />
      ) : null}

      {confirmClear ? (
        <ConfirmDialog
          title="Clear captured image?"
          tone="danger"
          confirmLabel="Clear image"
          description={
            <p>
              <strong>{value?.name ?? 'The captured image'}</strong> will be removed from this
              saree row. You can capture or select it again before saving the entry.
            </p>
          }
          onClose={() => setConfirmClear(false)}
          onConfirm={() => {
            setConfirmClear(false)
            clear()
          }}
        />
      ) : null}
    </div>
  )
}

function CameraModal({
  onCapture,
  onClose,
}: {
  onCapture: (value: ImageValue) => void
  onClose: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    const media = navigator.mediaDevices
    if (!media || typeof media.getUserMedia !== 'function') {
      setError('Camera capture is not available in this browser. Use Select Image instead.')
      return
    }
    media
      .getUserMedia({ video: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          setReady(true)
        }
      })
      .catch(() => {
        setError('Camera permission was denied or no camera was found. Use Select Image instead.')
      })
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  const shoot = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (!blob) return
      onCapture({ url: URL.createObjectURL(blob), name: `capture-${Date.now()}.png` })
    }, 'image/png')
  }

  return (
    <Modal title="Capture image" size="sm" onClose={onClose} footer={<>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="button" onClick={shoot} disabled={!ready || error !== null}>Take photo</Button>
        </>}>
          {error ? (
            <p className="text-danger">{error}</p>
          ) : (
            <video ref={videoRef} className="sarees-camera" autoPlay muted playsInline />
          )}
    </Modal>
  )
}
