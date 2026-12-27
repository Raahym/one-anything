'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useNotes } from '../../../lib/notes'
import { button, link, page, text, title } from '../../../lib/styles'

export default function NoteView({ id }: { id: string }) {
  const { notes } = useNotes()
  const [copied, setCopied] = useState(false)
  const note = notes?.find((other) => other.id === id)

  async function copy() {
    if (!note) return
    await navigator.clipboard.writeText(note.text)
    setCopied(true)
  }

  return (
    <main style={page}>
      {notes && <h1 style={title}>{note ? note.text : 'No such note'}</h1>}
      {note && <p style={text}>{note.done ? 'Done' : 'Not done yet'}</p>}
      {note && <button type="button" onClick={copy} style={button}>{copied ? 'Copied' : 'Copy text'}</button>}
      <Link href="/" style={link}>All notes</Link>
    </main>
  )
}
