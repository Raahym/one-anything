import { useEffect, useState } from 'react'

// The clock is read after mounting, so the first render does not depend on when it ran.
export function useNow() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => setNow(new Date()), [])
  return now
}

export function weekday(date: Date, width: 'long' | 'short' = 'long') {
  return date.toLocaleDateString('en-US', { weekday: width })
}

export function monthDay(date: Date) {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

export function shortDate(date: Date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function greeting(date: Date) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

// What the six days before today looked like: finished, planned.
const PAST: [number, number][] = [
  [4, 6],
  [6, 6],
  [3, 7],
  [5, 8],
  [2, 4],
  [5, 6],
]

export type Day = { date: Date; done: number; total: number; today: boolean }

export function lastSevenDays(now: Date, done: number, total: number): Day[] {
  return [...PAST, [done, total] as [number, number]].map(([d, t], index) => {
    const date = new Date(now)
    date.setDate(now.getDate() - (6 - index))
    return { date, done: d, total: t, today: index === 6 }
  })
}

export function bestDay(days: Day[]) {
  const share = (day: Day) => (day.total ? day.done / day.total : 0)
  return days.reduce((best, day) =>
    share(day) > share(best) || (share(day) === share(best) && day.done > best.done) ? day : best,
  )
}
