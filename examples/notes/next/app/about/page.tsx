import type { Metadata } from 'next'
import Link from 'next/link'
import { link, page, text, title } from '../../lib/styles'

export const metadata: Metadata = { title: 'About Notes' }

export default function About() {
  return (
    <main style={page}>
      <h1 style={title}>About</h1>
      <p style={text}>Notes stay on this device.</p>
      <Link href="/" style={link}>All notes</Link>
    </main>
  )
}
