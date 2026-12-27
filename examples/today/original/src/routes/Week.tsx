import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { bestDay, lastSevenDays, shortDate, useNow, weekday } from '../lib/day'
import { useTasks } from '../lib/tasks'
import { CheckMark, Chevron, Ring } from '../ui'

export default function Week() {
  const now = useNow()
  const { tasks } = useTasks()
  const days = now && tasks ? lastSevenDays(now, tasks.filter((task) => task.done).length, tasks.length) : null
  const best = days ? bestDay(days) : null
  const done = days?.reduce((sum, day) => sum + day.done, 0) ?? 0
  const total = days?.reduce((sum, day) => sum + day.total, 0) ?? 0

  return (
    <main className="page week">
      <title>Week · Today</title>
      <nav className="topbar" aria-label="Views">
        <Link to="/" className="pill">
          <Chevron left />
          Today
        </Link>
      </nav>

      <header className="week-head">
        <h1 className="date">
          <span className="date-weekday">{days ? `${shortDate(days[0].date)} – ${shortDate(days[6].date)}` : 'Last seven days'}</span>
          <span className="date-day">This week</span>
        </h1>
        <p className="greeting num">{days ? `${done} of ${total} tasks finished` : '\u00a0'}</p>
      </header>

      {days && best && (
        <>
          <section className="best" aria-label="Best day">
            <Ring share={best.total ? best.done / best.total : 0} size="small">
              {best.done === best.total && <CheckMark />}
            </Ring>
            <div>
              <p className="eyebrow">Best day</p>
              <p className="best-day">{weekday(best.date)}</p>
              <p className="muted num">{`${best.done} of ${best.total} finished`}</p>
            </div>
          </section>

          <ol className="days">
            {days.map((day) => (
              <li
                key={day.date.toDateString()}
                className="weekday"
                data-today={day.today || undefined}
                data-best={day === best || undefined}
                style={{ '--share': day.total ? day.done / day.total : 0 } as CSSProperties}
              >
                <span className="weekday-name">{day.today ? 'Today' : weekday(day.date, 'short')}</span>
                <span className="weekday-bar" aria-hidden="true">
                  <span />
                </span>
                <span className="weekday-count num">{`${day.done}/${day.total}`}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  )
}
