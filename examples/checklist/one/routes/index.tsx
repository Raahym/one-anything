import * as UI from 'one/ui'
import { useState } from 'react'

const ITEMS = ['Tests pass', 'Changelog written', 'Version updated', 'Docs reviewed']
const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } satisfies One.CSSProperties

export default function Checklist() {
  const [done, setDone] = useState([true, true, true, false])
  const [published, setPublished] = useState(false)
  const count = done.filter(Boolean).length
  const blocked = count < 4 || published

  function toggle(index: number) {
    setDone(done.map((value, i) => (i === index ? !value : value)))
    setPublished(false)
  }

  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 20, boxSizing: 'border-box', minHeight: '100vh', padding: 28, fontFamily: 'system-ui', fontSize: 14, color: '#f2f2f3', backgroundColor: '#131316' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={row}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Release checklist</h1>
          <span style={{ color: '#9b9ba3' }}>{count} of 4</span>
        </div>
        <div style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: '#2a2a30' }}>
          <div style={{ height: 6, borderRadius: 3, width: `${count * 25}%`, backgroundColor: '#4c7df0', transition: 'width 250ms ease-out' }} />
        </div>
      </div>
      <div style={{ borderRadius: 12, border: '1px solid #2a2a30', overflow: 'hidden', backgroundColor: '#1c1c20' }}>
        {ITEMS.map((item, i) => (
          <div key={item} style={{ ...row, height: 40, padding: '0 14px', borderTop: i ? '1px solid #2a2a30' : 0 }}>
            <span>{item}</span>
            <UI.Switch.Root
              aria-label={item}
              checked={done[i]}
              onCheckedChange={() => toggle(i)}
              style={{ display: 'flex', boxSizing: 'border-box', width: 36, height: 22, padding: 2, border: 0, borderRadius: 11, backgroundColor: done[i] ? '#4c7df0' : '#3a3a42', transition: 'background-color 150ms' }}
            >
              <UI.Switch.Thumb style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', transform: `translateX(${done[i] ? 14 : 0}px)`, transition: 'transform 150ms' }} />
            </UI.Switch.Root>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={blocked}
        onClick={() => setPublished(true)}
        style={{ height: 40, border: 0, borderRadius: 10, fontFamily: 'inherit', fontSize: 14, fontWeight: 600, color: '#fff', backgroundColor: '#4c7df0', opacity: blocked ? 0.45 : 1 }}
      >
        {published ? 'Published' : 'Publish'}
      </button>
    </main>
  )
}
