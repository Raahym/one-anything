import { iOS } from 'one/ios'

export function Seat({ checked, change }: { checked: boolean, change: (on: boolean) => void }) {
  return <iOS.Toggle label="Window seat" isOn={checked} onIsOnChange={change} style={{ width: '100%', height: 40 }} />
}
