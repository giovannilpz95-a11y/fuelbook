import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, addDays, dayTotals, saveSettings, targetsOf, today, useSettings, type ChartCfg, type Settings } from './db'
import { expenditure, forecastDate, nutritionScore } from './calc'
import { GROUPS, NBY, NUTRIENTS, fmt, type Nut } from './nutrients'
import { Bar, BarChart, Icon, LineChart, MacroBar, Page, Ring, Seg, useNav } from './ui'
import { HighlightGrid } from './Diary'
import { BiometricScreen } from './Diary'
import { FastingScreen } from './Fasting'

interface DayData { date: string; n: Nut; logged: boolean }
function useRange(from: string, to: string) {
  return useLiveQuery(async () => {
    const [es, ds] = await Promise.all([db.entries.where('date').between(from, to, true, true).toArray(), db.days.where('date').between(from, to, true, true).toArray()])
    const out: DayData[] = []
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const de = es.filter(e => e.date === d), day = ds.find(x => x.date === d)
      out.push({ date: d, n: dayTotals(de, day), logged: de.some(e => e.kind === 'food') })
    }
    return { days: out, weights: es.filter(e => e.bio?.type === 'weight').sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time) }
  }, [from, to])
}
function average(days: DayData[]): Nut {
  const logged = days.filter(d => d.logged)
  const o: Nut = {}
  for (const d of logged) for (const k in d.n) o[k] = (o[k] ?? 0) + d.n[k] / logged.length
  return o
}

export function Discover() {
  const [tab, setTab] = useState<'dash' | 'charts' | 'report'>('dash')
  return <>
    <div className="top big"><div className="title">Discover</div></div>
    <div style={{ padding: '8px 10px', background: 'var(--bg2)' }}><Seg value={tab} options={[['dash', 'Dashboard'], ['charts', 'Charts'], ['report', 'Report']]} onChange={setTab} /></div>
    <div className="page">
      {tab === 'dash' && <Dashboard />}
      {tab === 'charts' && <Charts />}
      {tab === 'report' && <ReportBody />}
    </div>
  </>
}

// ---------- dashboard ----------
function Dashboard() {
  const s = useSettings()
  return <>{s.dashCards.map(c => <div key={c}>
    {c === 'macros' && <MacroAvgCard s={s} />}
    {c === 'weightGoal' && <WeightGoalCard s={s} />}
    {c === 'weightChart' && <WeightChartCard s={s} />}
    {c === 'streak' && <StreakCard />}
    {c === 'energy' && <EnergyHistoryCard s={s} />}
    {c === 'fasting' && s.fasting.enabled && s.fasting.onDash && <FastingCard />}
  </div>)}
    {!s.dashCards.length && <div className="empty">All cards are hidden. Turn them on in More → Display.</div>}
    <div style={{ height: 16 }} />
  </>
}

function MacroAvgCard({ s }: { s: Settings }) {
  const nav = useNav()
  const [days, setDays] = useState(7)
  const r = useRange(addDays(today(), -(days - 1)), today())
  const avg = r ? average(r.days) : {}
  const t = targetsOf(s)
  return <div className="card">
    <div className="between"><b>Macro Targets Average</b>
      <select value={days} onChange={e => setDays(+e.target.value)} style={{ width: 130, minHeight: 36, padding: '4px 28px 4px 10px' }}>{[7, 14, 30].map(d => <option key={d} value={d}>Last {d} days</option>)}</select></div>
    <MacroBar name="Energy" value={avg.energy ?? 0} target={t.energy} unit="kcal" color="var(--energy)" right="pct" />
    <MacroBar name="Protein" value={avg.protein ?? 0} target={t.protein} unit="g" color="var(--protein)" right="pct" />
    <MacroBar name="Net Carbs" value={avg.netCarbs ?? 0} target={t.netCarbs} unit="g" color="var(--netCarbs)" right="pct" />
    <MacroBar name="Fat" value={avg.fat ?? 0} target={t.fat} unit="g" color="var(--fat)" right="pct" />
    <button className="link" style={{ width: '100%', justifyContent: 'center' }} onClick={() => nav.push(<ReportScreen from={addDays(today(), -(days - 1))} to={today()} />)}>VIEW FULL REPORT</button>
  </div>
}

function WeightGoalCard({ s }: { s: Settings }) {
  const nav = useNav()
  const f = forecastDate(s.profile, s.goal)
  return <div className="card">
    <b>Weight Goal</b>
    <div className="grid2" style={{ background: 'var(--deep)', borderRadius: 12, padding: 14, margin: '10px 0', textAlign: 'center' }}>
      <div><Icon n="scale" size={28} /><div className="sub">Weight Goal</div><b>{s.goal.goalLb ? `${fmt(s.goal.goalLb)} lbs` : 'Not set'}</b></div>
      <div><Icon n="target" size={28} /><div className="sub">Goal Forecast</div><b>{f ? f.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Maintaining'}</b></div>
    </div>
    <button className="btn fill block" onClick={() => nav.push(<BiometricScreen />)}>Log Weight</button>
  </div>
}

function WeightChartCard({ s, days = 28 }: { s: Settings; days?: number }) {
  const r = useRange(addDays(today(), -(days - 1)), today())
  const pts = (r?.weights ?? []).map(e => ({ x: e.date, y: e.bio!.value }))
  const change = pts.length > 1 ? pts[pts.length - 1].y - pts[0].y : 0
  return <div className="card">
    <b>Weight Change: {change > 0 ? '+' : ''}{fmt(change)} lbs</b>
    <LineChart points={pts} target={s.goal.goalLb || undefined} />
    <div className="tiny"><span style={{ color: 'var(--accent)' }}>—</span> Weight (lbs) &nbsp; - - Target: {s.goal.goalLb ? fmt(s.goal.goalLb) : 'not set'}</div>
  </div>
}

function StreakCard() {
  const streak = useLiveQuery(async () => {
    const dates = new Set((await db.entries.where('kind').equals('food').toArray()).map(e => e.date))
    let d = dates.has(today()) ? today() : addDays(today(), -1), n = 0
    while (dates.has(d)) { n++; d = addDays(d, -1) }
    return n
  }, []) ?? 0
  return <div className="card center">
    <b style={{ display: 'block', textAlign: 'left' }}>Your Streak</b>
    <div style={{ fontSize: 44, fontWeight: 800, color: 'var(--accent)' }}>{streak}</div>
    <div className="sub">{streak ? 'days in a row with food logged' : 'Start logging to begin your streak!'}</div>
  </div>
}

function EnergyHistoryCard({ s }: { s: Settings }) {
  const r = useRange(addDays(today(), -6), today())
  return <div className="card"><b>Energy History (kcal)</b>
    <BarChart bars={(r?.days ?? []).map(d => ({ x: d.date, v: [d.n.energy ?? 0] }))} target={targetsOf(s).energy} stackColors={['var(--energy)']} />
    <div className="tiny">Bars: consumed · dashed: energy target</div></div>
}

function FastingCard() {
  const nav = useNav()
  const cur = useLiveQuery(() => db.fasts.filter(f => !f.end).first(), [])
  const last = useLiveQuery(() => db.fasts.orderBy('start').reverse().filter(f => !!f.end).first(), [])
  return <button className="card" style={{ display: 'block', width: 'calc(100% - 20px)', textAlign: 'left' }} onClick={() => nav.push(<FastingScreen />)}>
    <div className="between"><b>Fasting</b><Icon n="chevR" size={18} /></div>
    <div className="sub">{cur ? `Fasting for ${((Date.now() - cur.start) / 3600e3).toFixed(1)} h of ${cur.goalH} h` : last ? `Last fast ${((last.end! - last.start) / 3600e3).toFixed(1)} h` : 'Not fasting'}</div>
    {cur && <Bar pct={(Date.now() - cur.start) / (cur.goalH * 3600e3)} color="var(--accent)" />}
  </button>
}

// ---------- charts ----------
const METRIC_NAME = (m: string) => m === 'calories' ? 'Calories Consumed (kcal)' : m === 'weight' ? 'Weight (lbs)' : `${NBY[m]?.name} (${NBY[m]?.unit})`
function Charts() {
  const s = useSettings()
  const nav = useNav()
  const add = () => nav.push(<AddChart />)
  return <>
    <div className="between" style={{ padding: '6px 14px' }}><span /><button className="link" onClick={add}><Icon n="plus" size={18} /> ADD CHART</button></div>
    {s.charts.map(c => <ChartCard key={c.id} c={c} s={s} />)}
    {!s.charts.length && <div className="empty">No charts. Tap Add Chart.</div>}
  </>
}
function ChartCard({ c, s }: { c: ChartCfg; s: Settings }) {
  const r = useRange(addDays(today(), -(c.days - 1)), today())
  const update = (p: Partial<ChartCfg>) => saveSettings({ charts: s.charts.map(x => (x.id === c.id ? { ...x, ...p } : x)) })
  const t = targetsOf(s)
  let body
  if (c.metric === 'calories') {
    body = <><BarChart bars={(r?.days ?? []).map(d => ({ x: d.date, v: [(d.n.protein ?? 0) * 4, (d.n.carbs ?? 0) * 4, (d.n.fat ?? 0) * 9, (d.n.alcohol ?? 0) * 7] }))} target={t.energy} stackColors={['var(--protein)', 'var(--netCarbs)', 'var(--fat)', 'var(--warn)']} />
      <div className="tiny flex" style={{ flexWrap: 'wrap', gap: 10 }}><span style={{ color: 'var(--protein)' }}>■ Protein</span><span style={{ color: 'var(--netCarbs)' }}>■ Carbs</span><span style={{ color: 'var(--fat)' }}>■ Fat</span><span style={{ color: 'var(--warn)' }}>■ Alcohol</span></div></>
  } else if (c.metric === 'weight') {
    body = <LineChart points={(r?.weights ?? []).map(e => ({ x: e.date, y: e.bio!.value }))} target={s.goal.goalLb || undefined} />
  } else {
    const tgt = t.ranges[c.metric]?.min ?? t.ranges[c.metric]?.max
    body = <BarChart bars={(r?.days ?? []).map(d => ({ x: d.date, v: [d.n[c.metric] ?? 0] }))} target={tgt} stackColors={['var(--link)']} />
  }
  return <div className="card">
    <div className="between"><b>{METRIC_NAME(c.metric)}</b>
      <div className="flex">
        <select value={c.days} onChange={e => update({ days: +e.target.value })} style={{ width: 92, minHeight: 34, padding: '4px 26px 4px 8px' }}>{[7, 14, 28, 60, 90, 180, 365].map(d => <option key={d} value={d}>{d} d</option>)}</select>
        <button className="ib" aria-label="Remove chart" onClick={() => saveSettings({ charts: s.charts.filter(x => x.id !== c.id) })}><Icon n="x" size={20} /></button>
      </div>
    </div>
    {body}
  </div>
}
function AddChart() {
  const nav = useNav()
  const s = useSettings()
  const pick = (metric: string) => { saveSettings({ charts: [...s.charts, { id: crypto.randomUUID(), metric, days: 28 }] }); nav.pop() }
  return <Page title="Add Chart">
    <div className="card flush">
      <button className="row tap" onClick={() => pick('calories')}>Calories (stacked by macro)</button>
      <button className="row tap" onClick={() => pick('weight')}>Weight</button>
    </div>
    {GROUPS.map(g => <div key={g}><h3 style={{ padding: '0 14px' }}>{g}</h3><div className="card flush">{NUTRIENTS.filter(n => n.group === g).map(n => <button key={n.id} className="row tap" onClick={() => pick(n.id)}>{n.name}</button>)}</div></div>)}
  </Page>
}

// ---------- report ----------
export function ReportScreen({ from, to }: { from: string; to: string }) {
  return <Page title={from === to ? 'Daily Report' : 'Report'}><ReportBody from={from} to={to} /></Page>
}
function ReportBody({ from: f0, to: t0 }: { from?: string; to?: string }) {
  const s = useSettings()
  const [from, setFrom] = useState(f0 ?? addDays(today(), -6))
  const [to, setTo] = useState(t0 ?? today())
  const r = useRange(from, to)
  const avg = r ? average(r.days) : {}
  const logged = r?.days.filter(d => d.logged).length ?? 0
  const t = targetsOf(s)
  const ex = expenditure(s.profile, s.goal, avg.energy ?? 0)
  const kcal = { p: (avg.protein ?? 0) * 4, c: (avg.carbs ?? 0) * 4, f: (avg.fat ?? 0) * 9, a: (avg.alcohol ?? 0) * 7 }
  const keys = Object.keys(t.ranges).filter(k => !s.scoreExclude.includes(k))
  const preset = (d: number) => { setFrom(addDays(today(), -(d - 1))); setTo(today()) }
  const card = (title: string, body: React.ReactNode) => <div className="card"><h2>{title}</h2>{body}</div>
  const label = from === to ? new Date(from + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : `Daily Average for ${new Date(from + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${new Date(to + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
  return <>
    <div className="center" style={{ color: 'var(--link)', fontWeight: 700, padding: '12px 10px 0', letterSpacing: '.04em' }}>{label}</div>
    <div className="chips" style={{ justifyContent: 'center' }}>{[1, 7, 14, 30].map(d => <button key={d} className="chip" onClick={() => preset(d)}>{d === 1 ? 'Today' : `${d} days`}</button>)}</div>
    <div className="grid2" style={{ padding: '0 10px' }}>
      <input type="date" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} aria-label="From" />
      <input type="date" value={to} min={from} onChange={e => e.target.value && setTo(e.target.value)} aria-label="To" />
    </div>
    <div className="tiny center" style={{ marginTop: 6 }}>Averaged over {logged} logged day{logged === 1 ? '' : 's'}</div>
    {card('Remaining', <div className="between"><div style={{ flex: 1 }}>
      <div className="between"><span>Energy Target</span><b>{fmt(t.energy)} kcal</b></div>
      <div className="between"><span className="muted">Consumed</span><span>- {fmt(avg.energy ?? 0)} kcal</span></div>
      <div className="between"><span>Remaining</span><b>{fmt(t.energy - (avg.energy ?? 0))} kcal</b></div>
    </div><div style={{ marginLeft: 14 }}><Ring pct={Math.max(0, 1 - (avg.energy ?? 0) / t.energy)} color="var(--energy)" size={84}><b>{Math.round(t.energy - (avg.energy ?? 0))}</b></Ring></div></div>)}
    {card('Consumed', <>
      <div className="between"><Ring pct={(avg.energy ?? 0) / t.energy} color="var(--protein)" size={84}><b>{Math.round(avg.energy ?? 0)}</b><div className="tiny">kcal</div></Ring></div>
      {[['Protein', kcal.p, 'var(--protein)'], ['Carbs', kcal.c, 'var(--netCarbs)'], ['Fat', kcal.f, 'var(--fat)'], ['Alcohol', kcal.a, 'var(--warn)']].map(([n, v, c]) => {
        const tot = kcal.p + kcal.c + kcal.f + kcal.a
        return <div key={n as string} className="between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span><span style={{ color: c as string }}>●</span> {n}</span><span className="sub">{fmt(v as number)} kcal · {tot ? Math.round(((v as number) / tot) * 100) : 0}%</span></div>
      })}
    </>)}
    {card('Expenditure', <>
      <div className="center"><Ring pct={1} color="var(--fat)" size={90}><b>{Math.round(ex.total)}</b><div className="tiny">kcal</div></Ring></div>
      {[['BMR', ex.bmr], ['Adjusted Baseline Activity', ex.activity], ['Thermic Effect of Food', ex.tef]].filter(([, v]) => s.goal.tef || v).map(([n, v]) =>
        <div key={n as string} className="between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span>{n}</span><span className="sub">{fmt(v as number)} kcal · {Math.round(((v as number) / ex.total) * 100)}%</span></div>)}
    </>)}
    {card('Macronutrient Targets', <>
      <MacroBar name="Energy" value={avg.energy ?? 0} target={t.energy} unit="kcal" color="var(--energy)" right="pct" />
      <MacroBar name="Protein" value={avg.protein ?? 0} target={t.protein} unit="g" color="var(--protein)" right="pct" />
      <MacroBar name="Net Carbs" value={avg.netCarbs ?? 0} target={t.netCarbs} unit="g" color="var(--netCarbs)" right="pct" />
      <MacroBar name="Fat" value={avg.fat ?? 0} target={t.fat} unit="g" color="var(--fat)" right="pct" />
    </>)}
    {card('Highlighted Targets', <HighlightGrid s={s} totals={avg} />)}
    {card('Nutrition Scores', <>
      <div className="between"><b>All Targets</b><span>{Math.round(nutritionScore(avg, t.ranges, keys) * 100)}%</span></div><Bar pct={nutritionScore(avg, t.ranges, keys)} color="var(--accent)" />
      {GROUPS.filter(g => g !== 'General').map(g => { const v = nutritionScore(avg, t.ranges, keys.filter(k => NBY[k]?.group === g)); return <div key={g} style={{ marginTop: 10 }}><div className="between"><span>{g}</span><span className="sub">{Math.round(v * 100)}%</span></div><Bar pct={v} color="var(--link)" /></div> })}
    </>)}
    {card('Complete Nutrient Summary', GROUPS.map(g => <div key={g}><h3>{g}</h3>
      {NUTRIENTS.filter(d => d.group === g).map(d => {
        const rg = t.ranges[d.id], tg = rg?.min ?? rg?.max, v = avg[d.id]
        const over = rg?.max != null && (v ?? 0) > rg.max
        return <div key={d.id} style={{ padding: '6px 0', paddingLeft: (d.indent ?? 0) * 12 }}>
          <div className="between"><span>{d.name}{d.id === 'energy' ? ' (Consumed)' : ''} <span className="tiny">{v == null ? '- No Data' : `- ${fmt(v, d.unit)}`}</span></span><span className={'tiny' + (over ? ' danger' : '')}>{tg ? `${Math.round(((v ?? 0) / tg) * 100)}%` : fmt(v ?? 0, d.unit)}</span></div>
          {tg ? <Bar pct={(v ?? 0) / tg} color={over ? 'var(--danger)' : 'var(--protein)'} /> : null}
        </div>
      })}
    </div>))}
    <div style={{ height: 16 }} />
  </>
}

