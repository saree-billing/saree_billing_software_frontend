import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react'
import { Button } from '../../components/ui/Button'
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
 * "Capture the image" cell: local preview ONLY — no upload, no API call.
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
    <div className="sarees-capture">
      {value ? (
        <div className="sarees-capture__preview">
          <img src={value.url} alt="" className="sarees-capture__thumb" />
          <span className="sarees-capture__name" title={value.name}>
            {value.name}
          </span>
          <button type="button" className="sarees-capture__clear" onClick={clear}>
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

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') onClose()
  }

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
    <div className="modal-overlay" role="presentation" onKeyDown={handleKeyDown}>
      <div className="modal modal--sm" role="dialog" aria-modal="true" aria-label="Capture image">
        <div className="modal__header">
          <h2 className="modal__title">Capture image</h2>
        </div>
        <div className="modal__body">
          {error ? (
            <p className="text-danger">{error}</p>
          ) : (
            <video ref={videoRef} className="sarees-camera" autoPlay muted playsInline />
          )}
        </div>
        <div className="modal__footer">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={shoot} disabled={!ready || error !== null}>
            Take photo
          </Button>
        </div>
      </div>
    </div>
  )
}
