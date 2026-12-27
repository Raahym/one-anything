import { Head, Link } from 'one'
import { Chevron, Ring } from '../lib/ui'

export default function NotFound() {
  return (
    <main className="page lost">
      <Head>
        <title>Not found · Today</title>
      </Head>
      <Ring share={0}>
        <p className="ring-count">
          <strong>404</strong>
        </p>
      </Ring>
      <h1 className="lost-title">Not on today’s list</h1>
      <p className="muted">This address does not lead to a page.</p>
      <Link href="/" className="pill">
        <Chevron left />
        Back to today
      </Link>
    </main>
  )
}
