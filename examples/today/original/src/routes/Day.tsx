import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { greeting, monthDay, useNow, weekday } from '../lib/day'
import { duration, nextId, TAGS, useTasks, type Tag, type Task } from '../lib/tasks'
import { CheckMark, Chevron, Ring, WeekIcon } from '../ui'

const FILTERS = ['All', 'Open', 'Done'] as const
type Filter = (typeof FILTERS)[number]

const LONGEST = 120


export default function Day() {
  const now = useNow()
  const { tasks, save } = useTasks()
  const [filter, setFilter] = useState<Filter>('All')
  const [title, setTitle] = useState('')
  const [tag, setTag] = useState<Tag>('Work')

  const all = tasks ?? []
  const done = all.filter((task) => task.done)
  const open = all.filter((task) => !task.done)
  const counts: Record<Filter, number> = { All: all.length, Open: open.length, Done: done.length }
  const shown = filter === 'All' ? all : filter === 'Open' ? open : done
  const next = open.find((task) => task.time) ?? open[0]
  const minutesLeft = open.reduce((sum, task) => sum + task.minutes, 0)
  const finished = tasks !== null && all.length > 0 && open.length === 0

  function toggle(task: Task) {
    save(all.map((other) => (other.id === task.id ? { ...other, done: !other.done } : other)))
  }

  function add() {
    if (!tasks || !title.trim()) return
    save([...tasks, { id: nextId(tasks), title: title.trim(), tag, time: '', minutes: 30, done: false, notes: '' }])
    setTitle('')
  }

  let line = ''
  if (now && tasks) {
    const rest = finished ? 'Everything is done.' : open.length === 1 ? 'One task to go.' : `${open.length} tasks to go.`
    line = `${greeting(now)}. ${rest}`
  }

  return (
    <main className="page day">
      <title>Today</title>
      <div className="side">
        <header className="masthead">
          <nav className="topbar" aria-label="Views">
            <Link to="/week" className="pill">
              <WeekIcon />
              Week
            </Link>
          </nav>
          <h1 className="date">
            <span className="date-weekday">{now ? weekday(now) : 'Today'}</span>
            <span className="date-day">{now ? monthDay(now) : '\u00a0'}</span>
          </h1>
          <p className="greeting">{line || '\u00a0'}</p>
        </header>

        <section className="summary" aria-label="Progress">
          <div
            role="progressbar"
            aria-label="Done today"
            aria-valuemin={0}
            aria-valuemax={all.length}
            aria-valuenow={done.length}
            aria-valuetext={`${done.length} of ${all.length}`}
            className="summary-ring"
          >
            <Ring share={all.length ? done.length / all.length : 0}>
              <p className="ring-count">
                <strong>{done.length}</strong> <span>of {all.length}</span>
              </p>
              <p className="ring-caption">done</p>
            </Ring>
          </div>
          <dl className="stats">
            <div className="stat">
              <dt>Next up</dt>
              <dd>{next ? next.title : 'Nothing'}</dd>
              {next && <dd className="stat-sub">{next.time || 'Anytime'}</dd>}
            </div>
            <div className="stat">
              <dt>Time left</dt>
              <dd className="num">{duration(minutesLeft)}</dd>
              <dd className="stat-sub">{open.length === 1 ? '1 task open' : `${open.length} tasks open`}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="tasks" aria-labelledby="tasks-title">
        <div className="tasks-head">
          <h2 id="tasks-title">Tasks</h2>
          <div className="segmented" role="group" aria-label="Show" style={{ '--i': FILTERS.indexOf(filter) } as CSSProperties}>
            <span className="segmented-thumb" aria-hidden="true" />
            {FILTERS.map((name) => (
              <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>
                {name} <span className="count">{counts[name]}</span>
              </button>
            ))}
          </div>
        </div>

        {finished && filter !== 'Open' && (
          <div className="finished">
            <Ring share={1} size="small">
              <CheckMark />
            </Ring>
            <div>
              <h3>All done for today</h3>
              <p>{`${all.length} of ${all.length} finished. The rest of the day is yours.`}</p>
            </div>
          </div>
        )}

        {tasks && shown.length === 0 && !(finished && filter !== 'Open') && (
          <p className="empty">{filter === 'Done' ? 'Nothing finished yet.' : 'Nothing open. Well done.'}</p>
        )}

        <ul className="cards">
          {shown.map((task) => (
            <li key={task.id} className="card" data-done={task.done || undefined} data-tag={task.tag.toLowerCase()}>
              <span className="check">
                <input type="checkbox" checked={task.done} aria-label={`Done: ${task.title}`} onChange={() => toggle(task)} />
                <CheckMark />
              </span>
              <div className="card-body">
                <Link to={`/task/${task.id}`} className="card-title">
                  {task.title}
                </Link>
                <p className="card-meta">
                  <span className="card-time">{task.time || 'Anytime'}</span>
                  <span className="tag">{task.tag}</span>
                  <span className="card-duration">
                    <span className="bar" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, (task.minutes / LONGEST) * 100)}%` }} />
                    </span>
                    {duration(task.minutes)}
                  </span>
                </p>
              </div>
              <Chevron />
            </li>
          ))}
        </ul>

        <form
          className="add"
          onSubmit={(event) => {
            event.preventDefault()
            add()
          }}
        >
          <input
            className="add-title"
            aria-label="New task"
            placeholder="New task"
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
          />
          <span className="add-tag" data-tag={tag.toLowerCase()}>
            <select aria-label="Tag" value={tag} onChange={(event) => setTag(event.currentTarget.value as Tag)}>
              {TAGS.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </span>
          <button type="submit" className="button primary" disabled={!title.trim()}>
            Add
          </button>
        </form>
      </section>
    </main>
  )
}
