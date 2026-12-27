import { macOS } from 'one/macos'

export function Seat({ checked, change }: { checked: boolean, change: (on: boolean) => void }) {
  return <macOS.Toggle label="Window seat" isOn={checked} onIsOnChange={event => change(event.isOn)} />
}
