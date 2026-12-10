import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, addDays, applyRepeats, dateLabel, dayTotals, exportBackup, logWeight, saveSettings, setWater, targetsOf, useSettings, MEAL_GROUPS, type Entry, type MealGroup, type Settings } from './db'
import { expenditure, nutritionScore } from './calc'
import { NBY, amt, fmt, type Nut } from './nutrients'
import { Bar, Icon, MacroBar, NumIn, Page, Ring, Seg, SwipeRow, useNav, type Nav } from './ui'
import { SearchScreen, BarcodeScreen, FoodDetail } from './Search'
import { SuggestScreen } from './Foods'
import { FastFoodHome } from './FastFood'
import { activeFast, startFast, stopFast, fastLabel } from './Fasting'
import { ReportScreen } from './Discover'

export function plusMenu(nav: Nav, group: MealGroup = 'Uncategorized') {
  nav.sheet([
    { label: 'Search', icon: 'search', onClick: () => nav.push(<SearchScreen group={group} />, { modal: true }) },
    { label: 'Barcode', icon: 'barcode', onClick: () => nav.push(<BarcodeScreen group={group} />, { modal: true }) },
    { label: 'Fast Food', icon: 'burger', onClick: () => nav.push(<FastFoodHome />) },
    { label: 'Add Biometric', icon: 'scale', onClick: () => nav.push(<BiometricScreen />) },
    { label: 'Add Note', icon: 'note', onClick: () => nav.push(<NoteScreen group={group} />) },
    { label: 'Suggest Food', icon: 'bulb', onClick: () => nav.push(<SuggestScreen />) },
    { label: 'New Fast', icon: 'timer', onClick: async () => { if (await activeFast()) nav.toast('A fast is already running'); else { await startFast(); nav.toast('Fast started') } } },
  ])
}

const PAGE_TITLE = { energy: 'Energy Summary', macros: 'Targets', highlight: 'Highlighted Nutrients', score: 'Nutrition Scores' }

export function Diary() {
  const nav = useNav()
  const s = useSettings()
  const date = nav.date
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date]) ?? []
  const day = useLiveQuery(() => db.days.get(date), [date])
  const fast = useLiveQuery(() => db.fasts.filter(f => !f.end).first(), [])
  const fastsToday = useLiveQuery(() => db.fasts.toArray(), [])?.filter(f => isoOf(f.start) === date || (f.end && isoOf(f.end) === date)) ?? []
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [multi, setMulti] = useState<Set<number> | null>(null)
  const dateInput = useRef<HTMLInputElement>(null)

  useEffect(() => { applyRepeats(date) }, [date])
  const totals = useMemo(() => dayTotals(entries, day), [entries, day])
  const backupDue = !s.lastBackup || Date.now() - s.lastBackup > 7 * 864e5

  const byGroup = (g: MealGroup) => entries.filter(e => e.group === g).sort((a, b) => (a.order ?? a.id!) - (b.order ?? b.id!))
  const menu = () => nav.sheet([
    { label: day?.complete ? 'Mark Day Incomplete' : 'Complete Day', icon: 'checkCircle', onClick: () => toggleComplete() },
    { label: 'View Daily Report', icon: 'report', onClick: () => nav.push(<ReportScreen from={date} to={date} />) },
    { label: 'Sort All Entries By Time', icon: 'sort', onClick: async () => { const sorted = [...entries].sort((a, b) => a.time - b.time); await db.transaction('rw', db.entries, () => Promise.all(sorted.map((e, i) => db.entries.update(e.id!, { order: i })))); nav.toast('Sorted by time') } },
    { label: 'Multi-Select', icon: 'multi', onClick: () => setMulti(new Set()) },
    { label: 'Copy Current Day', icon: 'copy', onClick: () => copyDay(date, null) },
    { label: 'Copy Previous Day', icon: 'copy', onClick: () => copyDay(addDays(date, -1), date) },
    { label: 'Delete All Diary Entries', icon: 'trash', danger: true, onClick: async () => { if (confirm(`Delete all ${entries.length} entries for ${dateLabel(date)}? This cannot be undone.`)) { await db.entries.where('date').equals(date).delete(); nav.toast('Entries deleted') } } },
  ])
  const toggleComplete = async () => { await db.days.put({ ...(day ?? { date }), complete: !day?.complete }) }
  const copyDay = async (from: string, to: string | null) => {
    const target = to ?? prompt('Copy this day to which date? (YYYY-MM-DD)', addDays(date, 1))
    if (!target || !/^\d{4}-\d{2}-\d{2}$/.test(target)) return
    const src = (await db.entries.where('date').equals(from).toArray()).filter(e => e.kind === 'food' || e.kind === 'note')
    if (!src.length) { nav.toast('Nothing to copy'); return }
    await db.entries.bulkAdd(src.map(({ id, order, repeatId, ...e }) => ({ ...e, date: target, time: Date.now() })))
    nav.toast(`Copied ${src.length} entries to ${dateLabel(target)}`)
  }

  return <>
    <div className="top">
      <button className="ib" aria-label="Complete day" onClick={toggleComplete} style={{ color: day?.complete ? 'var(--accent)' : undefined }}><Icon n="checkCircle" /></button>
      <div className="title flex" style={{ justifyContent: 'center' }}>
        <button className="ib" aria-label="Previous day" onClick={() => nav.setDate(addDays(date, -1))}><Icon n="chevL" /></button>
        <button style={{ position: 'relative', minWidth: 110, minHeight: 44, fontWeight: 700, fontSize: 20 }} onClick={() => dateInput.current?.showPicker?.()}>
          {dateLabel(date)}
          <input ref={dateInput} type="date" value={date} onChange={e => e.target.value && nav.setDate(e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0, minHeight: 0 }} aria-label="Pick date" />
        </button>
        <button className="ib" aria-label="Next day" onClick={() => nav.setDate(addDays(date, 1))}><Icon n="chevR" /></button>
      </div>
      <button className="ib" aria-label="Add" onClick={() => plusMenu(nav)}><Icon n="plus" /></button>
      <button className="ib" aria-label="Menu" onClick={menu}><Icon n="dots" /></button>
    </div>
    <div className="page">
      {multi && <MultiBar sel={multi} entries={entries} done={() => setMulti(null)} />}
      <SummaryCard s={s} totals={totals} date={date} />
      {backupDue && <div className="banner dark"><Icon n="data" size={22} /><div className="grow" style={{ flex: 1 }}>Time for your weekly backup.</div><button className="link" onClick={exportBackup}>Back up</button></div>}
      {s.fasting.enabled && s.fasting.onDiary && fast && <FastBanner start={fast.start} goalH={fast.goalH} countDown={s.fasting.countDown} />}
      <WaterCard s={s} oz={day?.waterOz ?? 0} totalWater={totals.water} date={date} />
      {MEAL_GROUPS.map(g => {
        const list = byGroup(g)
        const kcal = list.reduce((a, e) => a + (e.n?.energy ?? 0), 0)
        const open = !(collapsed[g] ?? false)
        return <div className="card flush" key={g}>
          <div className="group-h">
            <button className="ib" aria-label={`Add to ${g}`} style={{ color: 'var(--link)' }} onClick={() => nav.push(<SearchScreen group={g} />, { modal: true })}><Icon n="plus" /></button>
            <button className="grow" style={{ textAlign: 'left', minHeight: 44 }} onClick={() => setCollapsed(c => ({ ...c, [g]: open }))}>{g}{list.length > 0 && <span className="sub" style={{ marginLeft: 8, fontWeight: 400 }}>{fmt(kcal)} kcal</span>}</button>
            <button className="ib" aria-label="Collapse" onClick={() => setCollapsed(c => ({ ...c, [g]: open }))}><Icon n={open ? 'chevU' : 'chevD'} /></button>
          </div>
          {open && list.map(e => <EntryRow key={e.id} e={e} multi={multi} setMulti={setMulti} />)}
          {open && g === 'Uncategorized' && fastsToday.map(f => <div className="entry" key={'f' + f.id}><Icon n="timer" size={20} /><div className="grow"><div>Fast</div><div className="sub">{fastLabel(f)}</div></div></div>)}
        </div>
      })}
      <div style={{ height: 20 }} />
    </div>
  </>
}

const isoOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function EntryRow({ e, multi, setMulti }: { e: Entry; multi: Set<number> | null; setMulti: (s: Set<number>) => void }) {
  const nav = useNav()
  const time = new Date(e.time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const edit = async () => {
    if (e.kind === 'food') {
      const food = e.foodId ? await db.foods.get(e.foodId) : undefined
      if (food) nav.push(<FoodDetail food={food} entry={e} />, { modal: true })
      else nav.toast('Original food not on this device')
    } else if (e.kind === 'note') nav.push(<NoteScreen entry={e} />)
    else nav.push(<BiometricScreen entry={e} />)
  }
  const del = () => db.entries.delete(e.id!)
  const icon = e.kind === 'note' ? 'note' : e.kind === 'bio' ? 'scale' : null
  const body = <div className="entry">
    {multi && <input type="checkbox" checked={multi.has(e.id!)} onChange={() => { const n = new Set(multi); n.has(e.id!) ? n.delete(e.id!) : n.add(e.id!); setMulti(n) }} aria-label="Select" />}
    {icon && <Icon n={icon} size={20} />}
    <div className="grow">
      <div className="ell">{e.kind === 'note' ? e.text : e.name}</div>
      <div className="sub ell">
        {e.kind === 'food' && <>{amt(e.amount, e.unit)} · {time}{e.tag && <> · <span className="tag ff">{e.tag}</span></>}</>}
        {e.kind === 'bio' && <>{e.bio!.type === 'weight' ? `${fmt(e.bio!.value)} lbs` : `${fmt(e.bio!.value)}% body fat`} · {time}</>}
        {e.kind === 'note' && time}
      </div>
    </div>
    {e.kind === 'food' && <div className="val">{fmt(e.n?.energy)} kcal</div>}
  </div>
  if (multi) return body
  return <SwipeRow onEdit={edit} onDelete={del} onTap={edit}>{body}</SwipeRow>
}

function MultiBar({ sel, entries, done }: { sel: Set<number>; entries: Entry[]; done: () => void }) {
  const nav = useNav()
  const ids = [...sel]
  const move = () => nav.sheet(MEAL_GROUPS.map(g => ({ label: g, onClick: async () => { await Promise.all(ids.map(id => db.entries.update(id, { group: g }))); done() } })), 'Move to group')
  const copy = async () => {
    const to = prompt('Copy selected entries to date (YYYY-MM-DD)', nav.date)
    if (!to || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return
    await db.entries.bulkAdd(entries.filter(e => sel.has(e.id!)).map(({ id, order, repeatId, ...e }) => ({ ...e, date: to, time: Date.now() })))
    nav.toast(`Copied ${ids.length}`); done()
  }
  const del = async () => { if (confirm(`Delete ${ids.length} entries?`)) { await db.entries.bulkDelete(ids); done() } }
  return <div className="card between" style={{ position: 'sticky', top: 0, zIndex: 3 }}>
    <b>{sel.size} selected</b>
    <div className="flex">
      <button className="btn ghost" disabled={!sel.size} onClick={move}>Move</button>
      <button className="btn ghost" disabled={!sel.size} onClick={copy}>Copy</button>
      <button className="btn ghost danger" disabled={!sel.size} onClick={del}>Delete</button>
      <button className="ib" aria-label="Done" onClick={done}><Icon n="x" /></button>
    </div>
  </div>
}

// ---------- summary card ----------
export function SummaryCard({ s, totals, date }: { s: Settings; totals: Nut; date: string }) {
  const pager = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const pages = s.summaryPages.length ? s.summaryPages : ['macros' as const]
  const go = (i: number) => pager.current?.scrollTo({ left: i * pager.current.clientWidth, behavior: 'smooth' })
  return <div className="card" style={{ paddingBottom: 6 }}>
    <div className="between" style={{ marginBottom: 6 }}>
      <b className="sub" style={{ textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text)' }}>{PAGE_TITLE[pages[page]]}</b>
      {pages[page] === 'macros' && <button className="sub flex" style={{ minHeight: 32, color: 'var(--text)', fontWeight: 600 }} onClick={() => saveSettings({ showRemaining: !s.showRemaining })}>{s.showRemaining ? 'REMAINING' : 'TARGET'} <span style={{ color: 'var(--link)' }}><Icon n="swap" size={18} /></span></button>}
    </div>
    <div className="pager" ref={pager} onScroll={e => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {pages.map(p => <div key={p}>
        {p === 'energy' && <EnergyPage s={s} totals={totals} date={date} />}
        {p === 'macros' && <MacroPage s={s} totals={totals} />}
        {p === 'highlight' && <HighlightGrid s={s} totals={totals} />}
        {p === 'score' && <ScorePage s={s} totals={totals} />}
      </div>)}
    </div>
    {pages.length > 1 && <div className="dots">
      <button className="ib" aria-label="Previous page" onClick={() => go(Math.max(0, page - 1))}><Icon n="chevL" size={18} /></button>
      {pages.map((p, i) => <i key={p} className={i === page ? 'on' : ''} />)}
      <button className="ib" aria-label="Next page" onClick={() => go(Math.min(pages.length - 1, page + 1))}><Icon n="chevR" size={18} /></button>
    </div>}
  </div>
}

function EnergyPage({ s, totals }: { s: Settings; totals: Nut; date: string }) {
  const consumed = totals.energy ?? 0
  const ex = expenditure(s.profile, s.goal, consumed).total
  const t = targetsOf(s).energy
  const remaining = t - consumed
  return <div className="ring-wrap" style={{ padding: '6px 0' }}>
    <div><Ring pct={consumed / t} color="var(--protein)"><b>{Math.round(consumed)}</b><div className="tiny">kcal</div></Ring><div className="sub" style={{ marginTop: 6 }}>Consumed</div></div>
    <div><Ring pct={1} color="var(--fat)" size={104}><b>{Math.round(ex)}</b><div className="tiny">kcal</div></Ring><div className="sub" style={{ marginTop: 6 }}>Expenditure</div></div>
    <div><Ring pct={Math.max(0, remaining / t)} color="var(--energy)"><b>{Math.round(remaining)}</b><div className="tiny">kcal</div></Ring><div className="sub" style={{ marginTop: 6 }}>Remaining</div></div>
  </div>
}

export function MacroPage({ s, totals, preview }: { s: Settings; totals: Nut; preview?: Nut }) {
  const t = targetsOf(s)
  const right = s.showRemaining ? 'remaining' : 'target'
  return <div>
    <MacroBar name="Energy" value={totals.energy ?? 0} target={t.energy} unit="kcal" color="var(--energy)" right={right} preview={preview?.energy} />
    <MacroBar name="Protein" value={totals.protein ?? 0} target={t.protein} unit="g" color="var(--protein)" right={right} preview={preview?.protein} />
    <MacroBar name="Net Carbs" value={totals.netCarbs ?? 0} target={t.netCarbs} unit="g" color="var(--netCarbs)" right={right} preview={preview?.netCarbs} />
    <MacroBar name="Fat" value={totals.fat ?? 0} target={t.fat} unit="g" color="var(--fat)" right={right} preview={preview?.fat} />
  </div>
}

export function HighlightGrid({ s, totals }: { s: Settings; totals: Nut }) {
  const r = targetsOf(s).ranges
  return <div className="grid2" style={{ padding: '4px 0' }}>
    {s.highlighted.map(id => {
      const t = r[id]?.min ?? r[id]?.max, pct = t ? (totals[id] ?? 0) / t : 0
      return <div key={id}><div className="between" style={{ marginBottom: 4 }}><span className="ell">{NBY[id]?.name.replace(/ \(.*/, '') ?? id}</span><span className="tiny">{Math.round(pct * 100)}%</span></div><Bar pct={pct} color="var(--protein)" /></div>
    })}
  </div>
}

function ScorePage({ s, totals }: { s: Settings; totals: Nut }) {
  const r = targetsOf(s).ranges
  const keys = Object.keys(r).filter(k => !s.scoreExclude.includes(k))
  const score = nutritionScore(totals, r, keys)
  const groups = ['Vitamins', 'Minerals', 'Protein'] as const
  return <div style={{ padding: '4px 0' }}>
    <div className="between"><b>All Targets</b><span>{Math.round(score * 100)}%</span></div>
    <Bar pct={score} color="var(--accent)" />
    <div className="grid2" style={{ marginTop: 12 }}>
      {groups.map(g => { const v = nutritionScore(totals, r, keys.filter(k => NBY[k]?.group === g)); return <div key={g}><div className="between"><span>{g}</span><span className="tiny">{Math.round(v * 100)}%</span></div><Bar pct={v} color="var(--link)" /></div> })}
      {(() => { const v = nutritionScore(totals, r, keys.filter(k => ['energy', 'protein', 'netCarbs', 'fat'].includes(k))); return <div><div className="between"><span>Macros</span><span className="tiny">{Math.round(v * 100)}%</span></div><Bar pct={v} color="var(--link)" /></div> })()}
    </div>
  </div>
}

// ---------- water ----------
function WaterCard({ s, oz, totalWater, date }: { s: Settings; oz: number; totalWater?: number; date: string }) {
  const [open, setOpen] = useState(true)
  const [edit, setEdit] = useState(false)
  const n = Math.max(1, Math.round(s.water.goalOz / s.water.glassOz))
  const full = Math.floor(oz / s.water.glassOz)
  const target = targetsOf(s).ranges.water?.min ?? 3700
  return <div className="card">
    <div className="flex">
      <button className="ib" aria-label="Add a glass" style={{ color: 'var(--link)', marginLeft: -10 }} onClick={() => setWater(date, oz + s.water.glassOz)}><Icon n="plus" /></button>
      <button style={{ flex: 1, textAlign: 'left' }} onClick={() => setEdit(!edit)}><b style={{ fontSize: 19 }}>Water</b><div className="sub">{fmt(oz)} / {s.water.goalOz} fl oz</div></button>
      <button className="ib" aria-label="Collapse water" onClick={() => setOpen(!open)}><Icon n={open ? 'chevU' : 'chevD'} /></button>
    </div>
    {open && <>
      <div className="glasses" style={{ gridTemplateColumns: `repeat(${Math.min(n, 8)}, 1fr)` }}>
        {Array.from({ length: n }, (_, i) => <button key={i} aria-label={`Glass ${i + 1}`} className={'glass' + (i < full ? ' full' : i === full ? ' next' : '')}
          onClick={() => setWater(date, i < full ? i * s.water.glassOz : (i + 1) * s.water.glassOz)}>{i === full && <Icon n="plus" />}</button>)}
      </div>
      {edit && <div className="grid2" style={{ marginBottom: 10 }}>
        <label className="sub">Goal (fl oz)<NumIn value={s.water.goalOz} onChange={v => v && saveSettings({ water: { ...s.water, goalOz: v } })} /></label>
        <label className="sub">Glass size (fl oz)<NumIn value={s.water.glassOz} onChange={v => v && saveSettings({ water: { ...s.water, glassOz: v } })} /></label>
      </div>}
      {!s.water.hideTip && <div className="banner" style={{ margin: '0 0 10px' }}><span style={{ flex: 1 }}>Water added here counts toward your total water nutrient target.</span><button className="ib" aria-label="Dismiss" onClick={() => saveSettings({ water: { ...s.water, hideTip: true } })}><Icon n="x" /></button></div>}
      <div style={{ background: 'var(--deep)', borderRadius: 12, padding: 12 }}>
        <div className="between"><span><b>Total Water</b> <span className="muted">- {totalWater == null ? 'No Data' : `${fmt(totalWater / 1000)} L`}</span></span><span className="muted">{Math.round(((totalWater ?? 0) / target) * 100)}%</span></div>
        <Bar pct={(totalWater ?? 0) / target} color="var(--netCarbs)" />
      </div>
    </>}
  </div>
}

function FastBanner({ start, goalH, countDown }: { start: number; goalH: number; countDown: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const el = Date.now() - start, goal = goalH * 3600e3
  const shown = countDown ? Math.max(0, goal - el) : el
  const hms = (ms: number) => `${Math.floor(ms / 3600e3)}h ${String(Math.floor(ms / 60e3) % 60).padStart(2, '0')}m ${String(Math.floor(ms / 1e3) % 60).padStart(2, '0')}s`
  return <div className="card">
    <div className="between"><b>Fasting {countDown ? '· remaining' : ''}</b><button className="link" onClick={() => stopFast()}>End fast</button></div>
    <div style={{ fontSize: 26, fontWeight: 700, margin: '4px 0' }}>{hms(shown)}</div>
    <Bar pct={el / goal} color="var(--accent)" /><div className="tiny" style={{ marginTop: 4 }}>Goal {goalH} h</div>
  </div>
}

// ---------- biometric & note ----------
export function BiometricScreen({ entry }: { entry?: Entry }) {
  const nav = useNav()
  const s = useSettings()
  const [type, setType] = useState<'weight' | 'bodyfat'>(entry?.bio?.type ?? 'weight')
  const [val, setVal] = useState<number | undefined>(entry?.bio?.value ?? (type === 'weight' ? s.profile.weightLb || undefined : s.profile.bodyFat))
  const save = async () => {
    if (!val) return
    if (entry) await db.entries.update(entry.id!, { bio: { type, value: val } })
    if (type === 'weight') { if (entry) await db.entries.delete(entry.id!); await logWeight(entry?.date ?? nav.date, val) }
    else { if (!entry) await db.entries.add({ date: nav.date, time: Date.now(), group: 'Uncategorized', kind: 'bio', name: 'Body Fat', bio: { type, value: val } }); await saveSettings({ profile: { ...s.profile, bodyFat: val } }) }
    nav.pop(); nav.toast('Saved')
  }
  return <Page title={entry ? 'Edit Biometric' : 'Add Biometric'}>
    <div className="card"><Seg value={type} options={[['weight', 'Weight'], ['bodyfat', 'Body Fat %']]} onChange={t => { setType(t); setVal(t === 'weight' ? s.profile.weightLb || undefined : s.profile.bodyFat) }} /></div>
    <div className="card flush"><div className="input-row"><label>{type === 'weight' ? 'Weight (lbs)' : 'Body fat (%)'}</label><NumIn value={val} onChange={setVal} /></div></div>
    <div className="pad"><button className="btn fill block" onClick={save}>Save</button></div>
  </Page>
}

export function NoteScreen({ entry, group = 'Uncategorized' }: { entry?: Entry; group?: MealGroup }) {
  const nav = useNav()
  const [text, setText] = useState(entry?.text ?? '')
  const save = async () => {
    if (entry) await db.entries.update(entry.id!, { text })
    else if (text.trim()) await db.entries.add({ date: nav.date, time: Date.now(), group, kind: 'note', name: 'Note', text })
    nav.pop()
  }
  return <Page title={entry ? 'Edit Note' : 'Add Note'}>
    <div className="card"><textarea autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="Write a note for this day…" /></div>
    <div className="pad"><button className="btn fill block" onClick={save}>Save</button></div>
  </Page>
}

