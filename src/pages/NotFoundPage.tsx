import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="notfound">
      <p className="notfound__code">404</p>
      <h1 className="section-title">Page not found</h1>
      <p className="notfound__text">
        The page you tried to open does not exist. Return to the admin workspace to continue.
      </p>
      <Link className="btn btn--primary" to="/admin/home">
        Return to admin home
      </Link>
    </div>
  )
}
