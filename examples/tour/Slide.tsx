import * as UI from 'one/ui'
import { blue, line, row } from './tour'

export function Slide({ value, change }: { value: number, change: (value: number) => void }) {
  return (
    <UI.Slider.Root value={value} onValueChange={change} min={1} max={6} step={1}>
      <UI.Slider.Control style={{ ...row, height: 40, padding: '0 10px' }}>
        <UI.Slider.Track style={{ height: 6, width: '100%', backgroundColor: line, borderRadius: 3 }}>
          <UI.Slider.Indicator style={{ height: 6, borderRadius: 3, backgroundColor: blue }} />
          <UI.Slider.Thumb aria-label="Passengers" style={{ height: 24, width: 24, top: -9,
            backgroundColor: 'white', borderRadius: 12, boxShadow: '0 1px 7px #12285155' }} />
        </UI.Slider.Track>
      </UI.Slider.Control>
    </UI.Slider.Root>
  )
}
