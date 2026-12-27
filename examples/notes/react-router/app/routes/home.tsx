import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { useNotes } from '../lib/notes'
import { button, link, page, text as plain, title } from '../lib/styles'

const row = { display: 'flex', alignItems: 'center', gap: 12, width: '100%' } satisfies CSSProperties

export function meta() {
  return [{ title: 'Notes' }, { name: 'description', content: 'A short list of things to do.' }]
}

export default function Home() {
  const { notes, save } = useNotes()
  const [text, setText] = useState('')

  function add() {
    if (!notes || !text.trim()) return
    save([...notes, { id: String(notes.length + 1), text: text.trim(), done: false }])
    setText('')
  }

  const left = notes?.filter((note) => !note.done).length ?? 0
  return (
    <main style={page}>
      <h1 style={title}>Notes</h1>
      {notes && <p style={{ ...plain, color: '#5c6570' }}>{left === 1 ? '1 thing left' : `${left} things left`}</p>}
      {notes?.map((note) => (
        <div key={note.id} style={row}>
          <input
            type="checkbox"
            aria-label={`Done: ${note.text}`}
            checked={note.done}
            onChange={() => save(notes.map((other) => (other.id === note.id ? { ...other, done: !other.done } : other)))}
            style={{ width: 24, height: 24, margin: 0 }}
          />
          <Link to={`/note/${note.id}`} style={link}>{note.text}</Link>
        </div>
      ))}
      <form
        style={row}
        onSubmit={(event) => {
          event.preventDefault()
          // Enter leaves the field, as React Native's TextInput does.
          if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
          add()
        }}
      >
        <input
          aria-label="New note"
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          style={{ flex: 1, minWidth: 0, border: '1px solid #8a94a0', borderRadius: 8, padding: 10, fontSize: 17 }}
        />
        <button type="submit" disabled={!text.trim()} style={button}>Add</button>
      </form>
      <Link to="/about" style={link}>About</Link>
    </main>
  )
}
