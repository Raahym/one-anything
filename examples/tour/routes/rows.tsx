import { type VirtualListHandle } from 'one'
import * as UI from 'one/ui'
import { useRef } from 'react'
import { accent, button, line, orange, Page, row, useDemo, useTour } from '../tour'

const entries = Array.from({ length: 10_000 }, (_, i) => i + 1)
const hours = Array.from({ length: 24 }, (_, i) => i)

function chart(n: number) {
  const bars = hours.map(i => {
    const wave = Math.sin(i * 0.32 + n * 0.57) + Math.cos(i * 0.7 - n * 0.32)
    return Math.round(19 + wave * 7 + 4 * Math.sin(n * 123 + i * 39))
  })
  const peak = Math.max(...bars)
  return (
    <div style={{ ...row, height: 66, boxSizing: 'border-box', borderBottom: '1px solid ' + line }}>
      <span style={{ fontSize: 24, fontWeight: 750, letterSpacing: -1, color: n === 5000 ? orange : accent }}>
        {n.toLocaleString('en-US')}
      </span>
      <div aria-label={`Peak of ${peak} visitors`} style={{ ...row, alignItems: 'flex-end',
        width: '73%', height: 38, gap: 3 }}>
        {bars.map((value, i) => <div key={i} style={{ flex: 1, height: value, borderRadius: 5,
          backgroundColor: value === peak ? orange : 'light-dark(#2456C5, #739EFF)' }} />)}
      </div>
    </div>
  )
}

export default function Rows() {
  const list = useRef<VirtualListHandle>(null)
  const { height } = useTour()
  function jump(index: number) {
    list.current?.scrollToIndex({ index, animated: false, viewPosition: 0 })
  }
  useDemo(step => jump(step % 2 ? 0 : 4999), 2600)
  return (
    <Page title="Ten thousand" copy="Each row charts a day of visits by hour."
      action={<button onClick={() => jump(4999)} style={{ ...button, height: 44,
        width: 125, fontSize: 16, borderRadius: 22 }}>Row 5,000</button>}>
      <UI.VirtualList ref={list} items={entries} itemKey={n => n} estimatedRowHeight={66}
        renderItem={chart} style={{ flex: 1, minHeight: Math.min(240, height / 2) }} />
    </Page>
  )
}
