import type { Metadata } from 'next'
import Home from './home'

export const metadata: Metadata = {
  title: 'Notes',
  description: 'A short list of things to do.',
}

export default function Page() {
  return <Home />
}
