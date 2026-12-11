import { Link } from 'react-router-dom'

export function AuthLoading({ label = 'Checking your session…' }: { label?: string }) {
  return (
    <div className="auth-loading" role="status" aria-live="polite">
      <div className="auth-loading__brand">
        <span className="brand__mark" aria-hidden="true">
          S
        </span>
        <span className="brand__name">Saree BMS</span>
      </div>
      <span className="spinner spinner--lg" aria-hidden="true" />
      <p className="auth-loading__text">{label}</p>
      <Link to="/admin" className="visually-hidden">
        Go to sign in
      </Link>
    </div>
  )
}
