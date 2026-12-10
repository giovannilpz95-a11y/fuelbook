import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSettings, saveSettings, useSettings, type Fast } from './db'
import { Bar, NumRow, Page, Ring, Seg, ToggleRow, Icon } from './ui'

export const activeFast = () => db.fasts.filter(f => !f.end).first()
export async function startFast(start = Date.now(), goalH?: number) {
  const s = await getSettings()
  return db.fasts.add({ start, goalH: goalH ?? s.fasting.goalH })
}
export async function stopFast() { const f = await activeFast(); if (f) await db.fasts.update(f.id!, { end: Date.now() }) }

const hrs = (ms: number) => ms / 3600e3
export const fastLabel = (f: Fast) => {
  const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return f.end ? `${t(f.start)} – ${t(f.end)} · ${hrs(f.end - f.start).toFixed(1)} h of ${f.goalH} h` : `Started ${t(f.start)} · goal ${f.goalH} h`
}

/** Start the scheduled fast if its start time today has passed and nothing was started since. */
export async function checkScheduledFast() {
  const s = await getSettings()
  const sc = s.fasting.schedule
  if (!s.fasting.enabled || !sc || !sc.days.includes(new Date().getDay())) return
  const [h, m] = sc.start.split(':').map(Number)
  const at = new Date(); at.setHours(h, m, 0, 0)
  if (Date.now() < at.getTime() || Date.now() > at.getTime() + sc.hours * 3600e3) return
  if (await activeFast()) return
  const recent = await db.fasts.where('start').aboveOrEqual(at.getTime() - 60e3).count()
  if (!recent) await startFast(at.getTime(), sc.hours)
}

export function FastingScreen() {
  const s = useSettings()
  const f = s.fasting
  const set = (p: Partial<typeof f>) => saveSettings({ fasting: { ...f, ...p } })
  const fasts = useLiveQuery(() => db.fasts.orderBy('start').reverse().toArray(), []) ?? []
  const cur = fasts.find(x => !x.end)
  const done = fasts.filter(x => x.end)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const [open, setOpen] = useState<string | null>('stats')
  const durs = done.map(x => hrs(x.end! - x.start))
  const el = cur ? Date.now() - cur.start : 0
  const goal = (cur?.goalH ?? f.goalH) * 3600e3
  const shown = f.countDown ? Math.max(0, goal - el) : el
  const hms = (ms: number) => `${Math.floor(ms / 3600e3)}:${String(Math.floor(ms / 60e3) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1e3) % 60).padStart(2, '0')}`
  const sc = f.schedule ?? { days: [1, 2, 3, 4, 5], start: '20:00', hours: 16 }
  const section = (id: string, title: string, sub?: string) => <button className="row tap" onClick={() => setOpen(open === id ? null : id)}><div className="grow"><b>{title}</b>{sub && <div className="sub">{sub}</div>}</div><Icon n={open === id ? 'chevU' : 'chevD'} size={20} /></button>

  return <Page title="Fasting">
    <div className="card center">
      <Ring pct={el / goal} size={170} color="var(--accent)" stroke={12}>
        <div style={{ fontSize: 28, fontWeight: 700 }}>{hms(shown)}</div>
        <div className="tiny">{cur ? (f.countDown ? 'remaining' : 'elapsed') : 'not fasting'}</div>
      </Ring>
      <div className="sub" style={{ margin: '8px 0' }}>{cur ? fastLabel(cur) : `Goal ${f.goalH} h`}</div>
      {cur ? <button className="btn accent" onClick={stopFast}>End Fast</button> : <button className="btn fill" onClick={() => startFast()}>New Fast</button>}
    </div>
    <div className="card flush">
      <ToggleRow label="Enable Fasting" on={f.enabled} onChange={v => set({ enabled: v })} />
      <ToggleRow label="Show Fasting on Dashboard" on={f.onDash} onChange={v => set({ onDash: v })} />
      <ToggleRow label="Show Fasting on Diary" on={f.onDiary} onChange={v => set({ onDiary: v })} />
      <ToggleRow label="Ask to stop fast when adding food" on={f.askStop} onChange={v => set({ askStop: v })} />
      <div className="row"><div className="grow">Timer Direction<div className="sub">{f.countDown ? 'Counting down to goal' : 'Counting up from start time'}</div></div><div style={{ width: 140 }}><Seg value={f.countDown ? 'down' : 'up'} options={[['up', 'Up'], ['down', 'Down']]} onChange={v => set({ countDown: v === 'down' })} /></div></div>
      <NumRow label="Default fast length" value={f.goalH} onChange={v => v && set({ goalH: v })} unit="h" />
    </div>
    <div className="card flush">
      {section('stats', 'Fasting Stats')}
      {open === 'stats' && <div className="pad grid2">
        <div><div className="sub">Fasts completed</div><b>{done.length}</b></div>
        <div><div className="sub">Average</div><b>{durs.length ? (durs.reduce((a, b) => a + b, 0) / durs.length).toFixed(1) : 0} h</b></div>
        <div><div className="sub">Longest</div><b>{durs.length ? Math.max(...durs).toFixed(1) : 0} h</b></div>
        <div><div className="sub">Reached goal</div><b>{done.length ? Math.round((done.filter(x => hrs(x.end! - x.start) >= x.goalH).length / done.length) * 100) : 0}%</b></div>
      </div>}
      {section('sched', 'Scheduled Fast', f.schedule ? `${f.schedule.hours} h from ${f.schedule.start}` : 'No fasts scheduled')}
      {open === 'sched' && <div className="pad">
        <div className="flex" style={{ flexWrap: 'wrap', marginBottom: 10 }}>{'SMTWTFS'.split('').map((d, i) => <button key={i} className={'chip' + (sc.days.includes(i) ? ' on' : '')} onClick={() => set({ schedule: { ...sc, days: sc.days.includes(i) ? sc.days.filter(x => x !== i) : [...sc.days, i] } })}>{d}</button>)}</div>
        <div className="grid2">
          <label className="sub">Starts at<input type="time" value={sc.start} onChange={e => set({ schedule: { ...sc, start: e.target.value } })} /></label>
          <label className="sub">Length (h)<input inputMode="decimal" value={sc.hours} onChange={e => +e.target.value && set({ schedule: { ...sc, hours: +e.target.value } })} /></label>
        </div>
        <div className="flex" style={{ marginTop: 10 }}>
          {!f.schedule && <button className="btn fill" onClick={() => set({ schedule: sc })}>Turn on schedule</button>}
          {f.schedule && <button className="btn" onClick={() => set({ schedule: null })}>Turn off schedule</button>}
        </div>
        <div className="tiny" style={{ marginTop: 8 }}>Scheduled fasts start automatically when the app is open or next opened during the fasting window.</div>
      </div>}
      {section('hist', 'Fasting History', `${done.length} fasts`)}
      {open === 'hist' && done.map(x => <div key={x.id} className="row"><div className="grow"><div>{new Date(x.start).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</div><div className="sub">{fastLabel(x)}</div><Bar pct={hrs(x.end! - x.start) / x.goalH} color="var(--accent)" /></div><button className="ib" aria-label="Delete fast" onClick={() => db.fasts.delete(x.id!)}><Icon n="trash" size={20} /></button></div>)}
    </div>
  </Page>
}
