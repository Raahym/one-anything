import type { ReactNode } from 'react'

// The ring is the app's one idea: the day as a circle that closes as tasks finish.
export function Ring({ share, size = 'large', children }: { share: number; size?: 'large' | 'small'; children?: ReactNode }) {
  const percent = Math.round(Math.max(0, Math.min(1, share)) * 100)
  return (
    <div className={`ring ring-${size}`} data-full={percent === 100 || undefined}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ring-track" cx="60" cy="60" r="50" pathLength="100" />
        <circle
          className="ring-fill"
          cx="60"
          cy="60"
          r="50"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - percent}
          data-empty={percent === 0 || undefined}
        />
      </svg>
      {children && <div className="ring-center">{children}</div>}
    </div>
  )
}

export function CheckMark() {
  return (
    <svg className="check-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 12.5l3.6 3.6 7.4-8.2" pathLength="1" />
    </svg>
  )
}

export function Chevron({ left = false }: { left?: boolean }) {
  return (
    <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true">
      <path d={left ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
    </svg>
  )
}

export function WeekIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 19v-6M9.5 19V8M14 19v-9M18.5 19V5" />
    </svg>
  )
}
