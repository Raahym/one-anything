import { Link, data } from 'react-router'
import { link, page, title } from '../lib/styles'

export function loader() {
  return data(null, { status: 404 })
}

export function meta() {
  return [{ title: 'Not found' }]
}

export default function NotFound() {
  return (
    <main style={page}>
      <h1 style={title}>Nothing here</h1>
      <Link to="/" style={link}>All notes</Link>
    </main>
  )
}
