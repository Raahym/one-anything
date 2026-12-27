import { useEffect, useState } from 'react'

export type Note = { id: string; text: string; done: boolean }

const KEY = 'notes'
const FIRST: Note[] = [
  { id: '1', text: 'Buy milk', done: false },
  { id: '2', text: 'Call the bank', done: true },
]

// Read after mounting: the server has no storage.
export function useNotes() {
  const [notes, setNotes] = useState<Note[] | null>(null)
  useEffect(() => {
    const saved = localStorage.getItem(KEY)
    setNotes(saved ? JSON.parse(saved) : FIRST)
  }, [])
  function save(next: Note[]) {
    setNotes(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }
  return { notes, save }
}
