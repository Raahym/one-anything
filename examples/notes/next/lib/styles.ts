import type { CSSProperties } from 'react'

export const page = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 14,
  boxSizing: 'border-box',
  width: '100%',
  maxWidth: 560,
  margin: '0 auto',
  padding: 24,
  fontFamily: 'system-ui',
} satisfies CSSProperties

export const title = { margin: 0, fontSize: 32, fontWeight: 700 } satisfies CSSProperties
export const text = { margin: 0 } satisfies CSSProperties
export const link = { fontSize: 17, color: '#2456c5' } satisfies CSSProperties
export const button = {
  border: 0,
  borderRadius: 8,
  padding: '11px 18px',
  fontFamily: 'inherit',
  fontSize: 17,
  color: '#fff',
  backgroundColor: '#2456c5',
} satisfies CSSProperties
