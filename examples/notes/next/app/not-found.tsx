import type { Metadata } from 'next'
import Link from 'next/link'
import { link, page, title } from '../lib/styles'

export const metadata: Metadata = { title: 'Not found' }

export default function NotFound() {
  return (
    <main style={page}>
      <h1 style={title}>Nothing here</h1>
      <Link href="/" style={link}>All notes</Link>
    </main>
  )
}
