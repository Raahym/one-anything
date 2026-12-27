import { Link, useNavigate, useParams } from 'react-router'
import { duration, useTasks } from '../lib/tasks'
import { CheckMark, Chevron, Ring } from '../ui'

export default function TaskPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { tasks, save } = useTasks()
  const task = tasks?.find((other) => other.id === id)

  function update(change: { done?: boolean; notes?: string }) {
    if (!tasks || !task) return
    save(tasks.map((other) => (other.id === task.id ? { ...other, ...change } : other)))
  }

  function remove() {
    if (!tasks || !task) return
    save(tasks.filter((other) => other.id !== task.id))
    navigate('/', { replace: true })
  }

  return (
    <main className="page task-page">
      <title>{task ? `${task.title} · Today` : 'Task · Today'}</title>
      <nav className="topbar" aria-label="Views">
        <Link to="/" className="pill">
          <Chevron left />
          Today
        </Link>
      </nav>

      {tasks && !task && (
        <div className="sheet">
          <h1 className="sheet-title">No such task</h1>
          <p className="muted">It may have been deleted.</p>
        </div>
      )}

      {task && (
        <article className="sheet" data-done={task.done || undefined} data-tag={task.tag.toLowerCase()}>
          <div className="sheet-head">
            <div>
              <p className="tag">{task.tag}</p>
              <h1 className="sheet-title">{task.title}</h1>
              <p className="sheet-meta">
                <span>{task.time || 'Anytime'}</span>
                <span>{duration(task.minutes)}</span>
                <span className="status">{task.done ? 'Done' : 'Open'}</span>
              </p>
            </div>
            <Ring share={task.done ? 1 : 0} size="small">
              {task.done && <CheckMark />}
            </Ring>
          </div>

          <label className="field-label" htmlFor="notes">
            Notes
          </label>
          <textarea
            id="notes"
            className="notes"
            rows={6}
            placeholder="Add details, links or a first step"
            value={task.notes}
            onChange={(event) => update({ notes: event.currentTarget.value })}
          />

          <div className="actions">
            <button type="button" className="button primary" onClick={() => update({ done: !task.done })}>
              {task.done ? 'Reopen' : 'Mark done'}
            </button>
            <button type="button" className="button danger" onClick={remove}>
              Delete task
            </button>
          </div>
        </article>
      )}
    </main>
  )
}
