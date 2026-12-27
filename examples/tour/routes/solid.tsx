import { useFocusEffect } from 'one'
import { useRef } from 'react'
import { Gestures, useGesture } from 'one/gestures'
import { Canvas, Drawing as D, type CanvasProps } from 'one/ui'
import { Values, useValue } from 'one/values'
import { accent, blue, column, orange, Page, panel, useTour } from '../tour'

// Parallel rings form the two bevels, the enamel face and the copper core.
function outline(inset: number) {
  const r = 78 - inset, h = 260 - inset
  return [[-35, -h], [r, -h], [r, h], [-r, h], [-r, -98 + inset * 1.6],
    [-174 + inset, -45 + inset * 1.6], [-174 + inset, -158 + inset / 2]] as const
}

type Point = { x: number, y: number }
type Context = Parameters<CanvasProps['draw']>[0]

function render(canvas: Context, w: number, h: number, yaw: number, pitch: number) {
  const s = Math.min(w / 470, h / 695)
  const c = Math.cos(yaw), a = Math.sin(yaw), b = Math.sin(pitch)
  const center = w / 2 + 34 * c * s, floor = h * 0.45 + 260 * s * Math.cos(pitch)
  const paint = D.Paint()
  paint.setAntiAlias(true)
  function polygon(points: Point[], colors: string[], stops: number[] | null = null) {
    const path = D.PathBuilder.Make().moveTo(points[0].x, points[0].y)
    for (const p of points.slice(1)) path.lineTo(p.x, p.y)
    paint.setShader(D.Shader.MakeLinearGradient(
      { x: w * (0.23 + 0.3 * a), y: 0 }, { x: w * 0.77, y: floor },
      colors.map(color => D.Color(color)), stops, D.TileMode.Clamp))
    canvas.drawPath(path.close().build(), paint)
  }

  function mesh(mirror: boolean) {
    function ring(depth: number, inset: number) {
      return outline(inset).map(([x, y]) => ({
        x: center + s * (x * c + depth * a),
        y: floor + s * ((mirror ? 260 - y : y - 260) * Math.cos(pitch) + (depth * c - x * a) * b),
      }))
    }
    // Draw the far rim first. Winding in screen space culls hidden side faces.
    const sign = c < 0 ? -1 : 1
    let previous = ring(-100 * sign, 7)
    function band(depth: number, inset: number, colors: string[]) {
      const next = ring(depth * sign, inset)
      next.forEach((p, i) => {
        const j = (i + 1) % next.length, q = previous[i], r = next[j]
        const area = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
        if (area * sign * (mirror ? -1 : 1) <= 0) return
        const lit = depth < 90 ? ['#FFF3CE', '#FFAD51'] : ['#B4E4FF', '#417DFA']
        polygon([p, q, previous[j], r], !mirror && i === 0 ? lit : colors)
      })
      previous = next
    }
    band(-93, 0, ['#FFE7AF', orange, '#BB3610'])
    band(64, 0, ['#FFBA61', '#FF8832', orange, '#BD330F'])
    band(93, 0, ['#4385FF', '#1345AE', '#041952'])
    band(100, 7, ['#E3F6FF', '#71ABFF', '#3461CF', '#092477'])
    const shine = 0.42 + 0.26 * Math.sin(yaw * 2 + pitch)
    polygon(previous, ['#99D3FF', '#3671F5', '#568EFF', blue, '#0D318F', '#061844'],
      [0, shine - 0.13, shine, shine + 0.05, 0.83, 1])
  }

  paint.setAlphaf(0.18)
  paint.setMaskFilter(D.MaskFilter.MakeBlur(D.BlurStyle.Normal, 7, true))
  mesh(true)
  paint.setShader(null)
  paint.setColor(D.Color('#15235F66'))
  canvas.drawOval(D.XYWHRect(center - s * 151, floor - 12 * s, s * 308, 34 * s), paint)
  paint.setMaskFilter(null)
  paint.setAlphaf(1)
  mesh(false)
}

export default function Solid() {
  const { width, height, demo, reduced } = useTour()
  const yaw = useValue(-0.62), pitch = useValue(0.21), idle = useValue(0)
  const start = useRef({ yaw: 0, pitch: 0 })
  const h = Math.max(260, height - 270)
  useFocusEffect(() => {
    if (reduced) return
    idle.setSource(Values.timeline([
      { at: 0, value: 0 }, { at: demo ? 6200 : 5500, value: demo ? Math.PI * 2 : 0.42 },
    ], { iterations: Infinity, direction: demo ? 'normal' : 'alternate' }))
    return () => idle.stopAnimation()
  }, [demo, reduced, idle])

  const ref = useGesture(Gestures.pan({
    onBegin() {
      start.current = { yaw: yaw.get(), pitch: pitch.get() }
    },
    onChange({ translation }) {
      yaw.set(start.current.yaw + translation.x * 0.012)
      pitch.set(Math.max(-0.45, Math.min(0.55, start.current.pitch + translation.y * 0.004)))
    },
    onEnd({ velocity }) {
      if (reduced) return
      yaw.setSource(Values.timing(yaw.get() + velocity.x * 0.0028,
        { duration: 940, easing: [0.12, 0.65, 0.24, 1] }))
      pitch.setSource(Values.spring(0.21))
    },
  }))
  function spin() {
    if (reduced) yaw.set(yaw.get() + Math.PI / 4)
    else yaw.setSource(Values.timing(yaw.get() + Math.PI * 2, { duration: 1650 }))
  }
  return (
    <Page title="Solid" copy="Drag to spin the 1 on its axis.">
      <div ref={ref} style={{ ...column, flex: 1, minHeight: h, alignItems: 'center', justifyContent: 'center', touchAction: 'none' }}>
        <Canvas width={width - 44} height={h} signals={[yaw, pitch, idle]}
          draw={canvas => render(canvas, width - 44, h, yaw.get() + idle.get(), pitch.get())} />
      </div>
      <button onClick={spin} style={{ alignSelf: 'center', backgroundColor: panel, color: accent,
        padding: '13px 28px', fontFamily: 'system-ui', fontSize: 17, fontWeight: 700, border: 0,
        borderRadius: 28 }}>{reduced ? 'Turn' : 'Spin'}</button>
    </Page>
  )
}
