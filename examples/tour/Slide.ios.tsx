import { iOS } from 'one/ios'

export function Slide({ value, change }: { value: number, change: (value: number) => void }) {
  return <iOS.Slider value={value} onValueChange={change} in={[1, 6]} step={1} label="Passengers"
    style={{ width: '100%', height: 44 }} />
}
