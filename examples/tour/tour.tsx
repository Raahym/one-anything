import { Link, useFocusEffect, useReducedMotion, useSafeAreaInsets, useSearchParams, useWindowSize } from 'one'
import { useEffect, useRef, type ReactNode } from 'react'

export const blue = '#2456C5', orange = '#E8762C'
export const ink = 'light-dark(#101832, #F5F6FF)', muted = 'light-dark(#525F79, #AFBAD4)'
export const panel = 'light-dark(#FFFFFF, #1B2439)', line = 'light-dark(#DCE2EE, #303C56)'
export const accent = 'light-dark(#2456C5, #91B2FF)'
export const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } as const
export const column = { display: 'flex', flexDirection: 'column' } as const
export const button = {
  flexShrink: 0, border: 0, borderRadius: 19, height: 58, width: '100%', fontFamily: 'system-ui',
  fontSize: 19, letterSpacing: -0.5, fontWeight: 700, backgroundColor: blue, color: 'white',
} as const

export function useTour() {
  const screen = useWindowSize()
  const inset = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const demo = useSearchParams().get('demo') === '1' && !reduced
  const top = inset.top + 16, bottom = inset.bottom + 20
  const width = Math.min((screen.width || 390) - inset.left - inset.right, 560)
  return { demo, reduced, top, bottom, width, height: (screen.height || 844) - top - bottom, inset }
}

// Keep the filming clock independent of changes to controls.
export function useDemo(play: (step: number) => void, period: number) {
  const { demo } = useTour()
  const latest = useRef(play)
  useEffect(() => { latest.current = play })
  useFocusEffect(() => {
    if (!demo) return
    let step = 0
    function tick() {
      latest.current(step++)
      timer = setTimeout(tick, period)
    }
    let timer = setTimeout(tick, 950)
    return () => clearTimeout(timer)
  }, [demo, period])
}

export function Chevron({ back = false }) {
  return (
    <svg width="12" height="18" viewBox="0 0 12 18" fill="none" aria-hidden="true">
      <path d={back ? 'M10 2 3 9l7 7' : 'M2 2l7 7-7 7'} stroke="currentColor" strokeWidth="2.6"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Native text is cut at the end of its box, so the last letter must not be pulled in.
export function Tight({ children }: { children: string }) {
  return <>{children.slice(0, -1)}<span style={{ letterSpacing: 0 }}>{children.slice(-1)}</span></>
}

export function Page({ title, copy, children, action }: {
  title: string, copy: string, children: ReactNode, action?: ReactNode
}) {
  const { top, bottom, width, height, inset } = useTour()
  const size = Math.min(title.length > 9 ? width * 0.132 : width * 0.19, 84)
  const square = { position: 'absolute', width: 28, height: 28, borderRadius: 7 } as const
  return (
    <main style={{ ...column, colorScheme: 'light dark', color: ink, fontFamily: 'system-ui',
      backgroundColor: 'light-dark(#F2F5FB, #0A1020)', paddingLeft: inset.left,
      paddingRight: inset.right, alignItems: 'center', height: height + top + bottom,
      overflowX: 'hidden', overflowY: 'auto' }}>
      <div style={{ ...column, width, padding: `${top}px 22px ${bottom}px`, boxSizing: 'border-box',
        height: height + top + bottom, flexShrink: 0 }}>
        <div style={{ ...row, flexShrink: 0 }}>
          <Link href="/" asChild>
            <button aria-label="Back to One" style={{ ...row, justifyContent: 'center', paddingLeft: 10,
              width: 44, height: 44, borderRadius: 22, border: 0, backgroundColor: panel, color: ink }}>
              <Chevron back />
            </button>
          </Link>
          {action ?? <div aria-hidden style={{ position: 'relative', width: 42, height: 34 }}>
            <div style={{ ...square, bottom: 0, left: 0, backgroundColor: orange }} />
            <div style={{ ...square, top: 0, right: 0, backgroundColor: blue, textAlign: 'center',
              color: 'white', fontWeight: 900, fontSize: 21 }}>1</div>
          </div>}
        </div>
        <h1 style={{ flexShrink: 0, margin: '18px 0 8px', fontSize: size, fontWeight: 850,
          letterSpacing: -size * 0.05, lineHeight: 1.05 }}><Tight>{title}</Tight></h1>
        <div style={{ flexShrink: 0, color: muted, fontSize: 17, letterSpacing: -0.35, marginBottom: 18 }}>{copy}</div>
        {children}
      </div>
    </main>
  )
}
