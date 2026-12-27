import * as UI from 'one/ui'
import { blue, muted } from './tour'

export function Seat({ checked, change }: { checked: boolean, change: (on: boolean) => void }) {
  return (
    <>
      Window seat
      <UI.Switch.Root aria-label="Window seat" checked={checked} onCheckedChange={change}
        style={{ display: 'flex', backgroundColor: checked ? blue : muted, borderRadius: 16,
          width: 52, height: 32, boxSizing: 'border-box', padding: 3, border: 0 }}>
        <UI.Switch.Thumb style={{ backgroundColor: 'white', width: 26, height: 26, borderRadius: 13,
          transform: `translateX(${checked ? 20 : 0}px)` }} />
      </UI.Switch.Root>
    </>
  )
}
