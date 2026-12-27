import { useEffect, useRef, useState } from 'react'
import { Gestures, useGesture } from 'one/gestures'
import { Canvas, Drawing as D } from 'one/ui'
import { Values, useInterpolate, useValue, type Value } from 'one/values'
import { blue, button, column, line, muted, orange, Page, panel, row, useDemo, useTour } from '../tour'

const springs = [
  { name: 'Soft', stiffness: 56, damping: 13 },
  { name: 'Snap', stiffness: 340, damping: 28 },
  { name: 'Bounce', stiffness: 128, damping: 6 },
  { name: 'Float', stiffness: 32, damping: 4 },
]
type Point = { x: number, y: number }
function useBounded(value: Value<number>, low: number, high: number) {
  return useInterpolate(value, [low, high], [low, high], { left: 'clamp', right: 'clamp' })
}

export default function Springs() {
  const { width, height, reduced } = useTour()
  const [choice, setChoice] = useState(2)
  const w = width - 44, h = Math.max(242, height - 336)
  const radius = 34, range = w - radius * 2, floor = h * 0.63
  const dx = useValue(0), dy = useValue(0)
  const x = useBounded(dx, -range * 0.78, range * 0.22)
  const y = useBounded(dy, radius - floor, h - radius - floor)
  const trail = useRef<Point[]>([])
  const start = useRef({ x: 0, y: 0 })

  useEffect(() => {
    if (reduced) {
      dx.set(0)
      dy.set(0)
    }
  }, [reduced, dx, dy])

  function release(vx: number, vy: number) {
    const { stiffness, damping } = springs[choice]
    const spring = { stiffness, damping, mass: 1 }
    if (reduced) {
      trail.current = []
      dx.set(0)
      dy.set(0)
      return
    }
    dx.setSource(Values.spring(0, { ...spring, damping: damping + 6, velocity: vx }))
    dy.setSource(Values.spring(0, { ...spring, velocity: vy }))
  }

  function launch() {
    trail.current = []
    if (reduced) {
      setChoice(i => (i + 1) % springs.length)
      return
    }
    dx.set(-range * 0.78)
    dy.set(0)
    const { stiffness, damping } = springs[choice]
    release(range * 2, -h * (Math.sqrt(stiffness) + damping / 2) * 0.52)
  }
  useDemo(launch, 2900)

  const ref = useGesture(Gestures.pan({
    onBegin() {
      start.current = { x: x.get(), y: y.get() }
      trail.current = []
    },
    onChange({ translation }) {
      dx.set(start.current.x + translation.x)
      dy.set(start.current.y + translation.y)
    },
    onEnd: ({ velocity }) => release(velocity.x, velocity.y),
  }))

  return (
    <Page title="Springs" copy="Throw the ball and feel it pull back.">
      <div style={{ ...column, flex: 1, minHeight: h, justifyContent: 'center' }}>
        <div ref={ref} style={{ position: 'relative', height: h, overflow: 'hidden', touchAction: 'none' }}>
          <Canvas key={`${w}-${h}-${choice}`} width={w} height={h} signals={[x, y]} draw={canvas => {
            const points = trail.current
            const point = { x: radius + range * 0.78 + x.get(), y: floor + y.get() }
            const last = points.at(-1)
            if (!last && !x.get() && !y.get()) {
              // A completed throw on first paint, before the first touch.
              const arcs = [1, 3, 2, 1][choice], lift = [0.4, 0.32, 0.6, 0.56][choice]
              for (let i = 0; i < 200; i++) {
                const t = i / 200
                const px = 10 + (point.x - 10) * t
                const py = floor - h * lift * Math.abs(Math.sin(t * Math.PI * arcs)) * (1 - 0.74 * t)
                const prev = points.at(-1)
                if (!prev || Math.hypot(px - prev.x, py - prev.y) > 13) points.push({ x: px, y: py })
              }
            } else if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 10) {
              points.push(point)
              if (points.length > 42) points.shift()
            }
            const paint = D.Paint()
            points.forEach((p, i) => {
              const t = (i + 1) / points.length
              paint.setColor(D.Color(t < 0.51 ? orange : blue))
              paint.setAlphaf(0.32 + 0.62 * t)
              canvas.drawCircle(p.x, p.y, 3 + 4 * t, paint)
            })
          }} />
          <div motion={{ translateX: x, translateY: y }} style={{ position: 'absolute',
            left: range * 0.78, top: floor - radius, width: 68, height: 68, borderRadius: radius,
            backgroundImage: 'radial-gradient(circle at 32% 20%, #83B3FF, #336EF3 34%, #2456C5 63%, #0A286F)',
            boxShadow: '0 9px 16px rgba(22,64,173,0.22)' }} />
        </div>
      </div>
      <div style={{ ...row, borderRadius: 17, backgroundColor: line, padding: 4, marginBottom: 14 }}>
        {springs.map(({ name }, i) => (
          <button key={name} aria-pressed={choice === i} onClick={() => {
            if (i !== choice) trail.current = []
            setChoice(i)
          }}
            style={{ flex: 1, height: 42, border: 0, padding: 0, borderRadius: 14, fontFamily: 'system-ui',
              fontSize: 15, fontWeight: 700, color: choice === i ? 'light-dark(#2456C5, white)' : muted,
              backgroundColor: choice === i ? panel : 'transparent' }}>{name}</button>
        ))}
      </div>
      <button style={button} onClick={launch}>{reduced ? 'Next spring' : 'Throw'}</button>
    </Page>
  )
}
