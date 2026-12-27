import { One } from 'one'
import * as UI from 'one/ui'
import { useState } from 'react'
import { accent, blue, button, column, ink, line, orange, Page, panel, row, useDemo, useTour } from '../tour'
import { Seat } from '../Seat'

const routes = ['Milan', 'Vienna', 'Berlin']
const control = { fontFamily: 'system-ui', fontSize: 17, color: accent, fontWeight: 600,
  border: 0, padding: '10px 0', backgroundColor: 'transparent' } as const
const field = { ...row, minHeight: 58, borderBottom: '1px solid ' + line } as const

function Ticket({ city, day }: { city: string, day: string }) {
  return (
    <div style={{ ...column, position: 'relative', overflow: 'hidden', minHeight: 152, flex: 1,
      maxHeight: 300, borderRadius: 24, backgroundColor: blue, color: 'white', padding: 20,
      boxSizing: 'border-box', justifyContent: 'space-between' }}>
      <div style={{ position: 'absolute', right: 24, bottom: '16%', width: 92, height: 92,
        borderRadius: 46, backgroundColor: orange }} />
      {[0, 1, 2].map(i => <div key={i} style={{ position: 'absolute', width: '150%', height: '90%',
        backgroundColor: ['#739FFF', '#143D9E', '#0A1D50'][i], borderRadius: '50%',
        left: i === 1 ? '-75%' : '-4%', top: (52 + i * 11) + '%', transform: 'rotate(-9deg)' }} />)}
      <div style={{ position: 'relative', fontSize: 14, fontWeight: 650, letterSpacing: 1 }}>NIGHT TRAIN</div>
      <div style={{ position: 'relative' }}>
        <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1.7 }}>Paris to {city}</div>
        <div style={{ marginTop: 4, fontSize: 16 }}>{day} · 21:30</div>
      </div>
    </div>
  )
}

export default function Parts() {
  const { bottom } = useTour()
  const [open, setOpen] = useState(false)
  const [city, setCity] = useState('Milan')
  const [date, setDate] = useState<Date | null>(new Date(2027, 5, 12))
  const [windowSeat, setWindowSeat] = useState(true)
  const [seats, setSeats] = useState(2)
  useDemo(step => setOpen(step % 2 === 0), 2800)
  const day = date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) ?? 'Open date'
  const ticket = <Ticket city={city} day={day} />
  return (
    <Page title="Native parts" copy="Plan a trip on the night train.">
      {ticket}
      <div style={{ ...column, flexShrink: 0, margin: '18px 0', padding: '0 16px 12px', backgroundColor: panel,
        borderRadius: 22, fontSize: 17, fontWeight: 550 }}>
        <div style={field}>
          Destination
          <UI.Menu.Root>
            <UI.Menu.Trigger style={control}>{city} ▾</UI.Menu.Trigger>
            <UI.Menu.Popup side="bottom" align="end" style={{ padding: 8, border: 0,
              colorScheme: 'light dark', borderRadius: 18, backgroundColor: panel, boxShadow: '0 6px 30px #0003' }}>
              {routes.map(place => <UI.Menu.Item key={place} onClick={() => setCity(place)}
                style={{ ...control, padding: '12px 22px', color: ink }}>{place}</UI.Menu.Item>)}
            </UI.Menu.Popup>
          </UI.Menu.Root>
        </div>
        <div style={field}>
          Departure
          <UI.DateField aria-label="Departure" type="date" value={date} onValueChange={setDate} style={control} />
        </div>
        <div style={field}>
          <Seat checked={windowSeat} change={setWindowSeat} />
        </div>
        <div style={{ ...row, marginTop: 14 }}>Passengers<span style={{ color: accent }}>{seats}</span></div>
        <UI.Slider.Root value={seats} onValueChange={setSeats} min={1} max={6} step={1}>
          <UI.Slider.Control style={{ ...row, height: 40, padding: '0 10px' }}>
            <UI.Slider.Track style={{ height: 6, width: '100%', backgroundColor: line, borderRadius: 3 }}>
              <UI.Slider.Indicator style={{ height: 6, borderRadius: 3, backgroundColor: blue }} />
              <UI.Slider.Thumb aria-label="Passengers" style={{ height: 24, width: 24, top: -9,
                backgroundColor: 'white', borderRadius: 12, boxShadow: '0 1px 7px #12285155' }} />
            </UI.Slider.Track>
          </UI.Slider.Control>
        </UI.Slider.Root>
      </div>
      <UI.Sheet.Root open={open} onOpenChange={setOpen}>
        <UI.Sheet.Trigger style={button} onClick={() => One.Haptics.impact('medium')}>View ticket</UI.Sheet.Trigger>
        <UI.Sheet.Viewport>
          <UI.Sheet.Popup style={{ ...column, backgroundColor: panel, colorScheme: 'light dark',
            color: ink, fontFamily: 'system-ui', borderRadius: 28, padding: `24px 22px ${bottom}px`, gap: 18 }}>
            <UI.Sheet.Title style={{ fontSize: 32, letterSpacing: -1.4, margin: 0, fontWeight: 800 }}>Your trip</UI.Sheet.Title>
            {ticket}
            <div style={{ ...row, fontSize: 17 }}>
              <span>{seats} {seats === 1 ? 'passenger' : 'passengers'}</span>
              <span>{windowSeat ? 'Window seat' : 'Any seat'}</span>
            </div>
            <UI.Sheet.Close style={button}>Done</UI.Sheet.Close>
          </UI.Sheet.Popup>
        </UI.Sheet.Viewport>
      </UI.Sheet.Root>
    </Page>
  )
}
