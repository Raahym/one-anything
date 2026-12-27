import { Link } from 'react-router'
import { link, page, text, title } from '../lib/styles'

export function meta() {
  return [{ title: 'About Notes' }]
}

export default function About() {
  return (
    <main style={page}>
      <h1 style={title}>About</h1>
      <p style={text}>Notes stay on this device.</p>
      <Link to="/" style={link}>All notes</Link>
    </main>
  )
}
