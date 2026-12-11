import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../app/AuthProvider'
import { CheckIcon, EyeIcon, EyeOffIcon } from '../../components/icons'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/States'
import { TextField } from '../../components/ui/TextField'
import { ApiError } from '../../lib/api'

interface FieldErrors {
  username?: string
  password?: string
}

function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
      return 'Invalid username or password.'
    }
    if (error.code === 'RATE_LIMITED' || error.status === 429) {
      return 'Too many sign-in attempts. Please wait a moment and try again.'
    }
    if (error.code === 'NETWORK_ERROR') return error.message
    return error.message
  }
  return 'Sign in failed. Check your connection and try again.'
}

export function LoginPage() {
  const { login, bootstrapError } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    const nextErrors: FieldErrors = {}
    if (!username.trim()) nextErrors.username = 'Enter your username.'
    if (!password) nextErrors.password = 'Enter your password.'

    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setFormError(null)
      return
    }

    setSubmitting(true)
    setFormError(null)
    try {
      await login(username.trim(), password)
      navigate('/admin/home', { replace: true })
    } catch (error) {
      setFormError(loginErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login">
      <section className="login__brand" aria-label="About this workspace">
          <div className="login__brand-top">
            <img
              className="login__brand-logo"
              src="/assets/logo-ganesha.jpeg"
              alt="S P ARULBAALAAJI SILK"
            />
            <span className="login__brand-text">
              <span className="login__brand-name">S P ARULBAALAAJI SILK</span>
              <span className="login__brand-sub">Business management workspace</span>
            </span>
          </div>

        <div className="login__pitch">
          <p className="login__eyebrow">Admin workspace</p>
          <h1 className="login__title">Weavers, inventory and billing in one place.</h1>
          <p className="login__lead">
            A single admin console for maintaining weaver records, recording saree stock, and
            preparing account bills for the business.
          </p>
          <ul className="login__points">
            <li className="login__point">
              <CheckIcon size={16} />
              <span>Server-generated weaver and inventory IDs</span>
            </li>
            <li className="login__point">
              <CheckIcon size={16} />
              <span>Inventory records linked to saved weavers</span>
            </li>
            <li className="login__point">
              <CheckIcon size={16} />
              <span>Separate Account 1 and Account 2 billing ledgers</span>
            </li>
          </ul>
        </div>

        <p className="login__footnote">Authorised business staff only. Session expires after 8 hours.</p>
      </section>

      <section className="login__panel" aria-labelledby="login-title">
        <div className="login__form">
          <p className="login__form-eyebrow">STAFF ACCESS · ADMIN CONSOLE</p>
          <h2 className="login__form-title" id="login-title">
            Sign in
          </h2>
          <p className="login__form-text">
            Enter your administrator credentials to open the management screens.
          </p>

          <div className="login__form-body">
            <div className="form-stack">
              {bootstrapError && !formError ? (
                <Alert tone="error" title="Session check failed">
                  {bootstrapError}
                </Alert>
              ) : null}

              {formError ? (
                <Alert tone="error" title="Unable to sign in">
                  {formError}
                </Alert>
              ) : null}

              <form className="form-stack" onSubmit={handleSubmit} noValidate>
                <TextField
                  label="Username"
                  id="admin-username"
                  name="username"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value)
                    if (fieldErrors.username) {
                      setFieldErrors((current) => ({ ...current, username: undefined }))
                    }
                  }}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  enterKeyHint="next"
                  required
                  error={fieldErrors.username}
                  disabled={submitting}
                />

                <TextField
                  label="Password"
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    if (fieldErrors.password) {
                      setFieldErrors((current) => ({ ...current, password: undefined }))
                    }
                  }}
                  autoComplete="current-password"
                  spellCheck={false}
                  enterKeyHint="done"
                  required
                  error={fieldErrors.password}
                  disabled={submitting}
                  endAdornment={
                    <button
                      type="button"
                      className="input-wrap__action"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                      disabled={submitting}
                    >
                      {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  }
                />

                <Button
                  type="submit"
                  variant="primary"
                  className="btn--block login__submit"
                  loading={submitting}
                  loadingLabel="Signing in…"
                >
                  Sign in
                </Button>
              </form>

              {import.meta.env.DEV ? (
                <div className="demo-hint">
                  <strong>Development only:</strong> demo credentials are{' '}
                  <code>admin</code> / <code>admin</code>. Authentication happens on the backend.
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
