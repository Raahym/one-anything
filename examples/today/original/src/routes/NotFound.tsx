import { Link } from 'react-router'
import { Chevron, Ring } from '../ui'

export default function NotFound() {
  return (
    <main className="page lost">
      <title>Not found · Today</title>
      <Ring share={0}>
        <p className="ring-count">
          <strong>404</strong>
        </p>
      </Ring>
      <h1 className="lost-title">Not on today’s list</h1>
      <p className="muted">This address does not lead to a page.</p>
      <Link to="/" className="pill">
        <Chevron left />
        Back to today
      </Link>
    </main>
  )
}
