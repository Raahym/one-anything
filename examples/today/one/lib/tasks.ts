import { One } from 'one'
import { useEffect, useState } from 'react'

export const TAGS = ['Work', 'Health', 'Home', 'Ideas'] as const
export type Tag = (typeof TAGS)[number]

export type Task = {
  id: string
  title: string
  tag: Tag
  time: string
  minutes: number
  done: boolean
  notes: string
}

const KEY = 'today'

const FIRST: Task[] = [
  { id: '1', title: 'Morning run', tag: 'Health', time: '07:30', minutes: 30, done: true, notes: '' },
  { id: '2', title: 'Review pull requests', tag: 'Work', time: '09:00', minutes: 45, done: true, notes: '' },
  { id: '3', title: 'Write the launch notes', tag: 'Work', time: '10:30', minutes: 90, done: false, notes: '' },
  { id: '4', title: 'Call the plumber', tag: 'Home', time: '12:15', minutes: 15, done: true, notes: 'Kitchen tap drips. Ask about Thursday.' },
  { id: '5', title: 'Sketch onboarding ideas', tag: 'Ideas', time: '14:00', minutes: 60, done: false, notes: '' },
  { id: '6', title: 'Pick up groceries', tag: 'Home', time: '17:30', minutes: 30, done: false, notes: 'Lemons, rice, coffee beans.' },
  { id: '7', title: 'Stretch and read', tag: 'Health', time: '21:00', minutes: 20, done: false, notes: '' },
]

// Read after mounting: the pages are prerendered, where there is no storage.
export function useTasks() {
  const [tasks, setTasks] = useState<Task[] | null>(null)
  useEffect(() => {
    const saved = One.Storage.getItem(KEY)
    setTasks(saved ? JSON.parse(saved) : FIRST)
  }, [])
  function save(next: Task[]) {
    setTasks(next)
    One.Storage.setItem(KEY, JSON.stringify(next))
  }
  return { tasks, save }
}

export function nextId(tasks: Task[]) {
  return String(tasks.reduce((max, task) => Math.max(max, Number(task.id) || 0), 0) + 1)
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}
