import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { db, cacheFood, logFood, logMeal, targetsOf, useSettings, MEAL_GROUPS, type Entry, type Food, type Meal, type MealGroup } from './db'
import { searchUSDA, searchBranded, lookupBarcode, matchLocal, unitOptions, SOURCE_TAG } from './fooddata'
import { GROUPS, NUTRIENTS, amt, derive, fmt, scale, sum, type Nut } from './nutrients'
import { Bar, Icon, MacroBar, NumIn, Page, useNav } from './ui'
import { FastFoodHome } from './FastFood'
import { activeFast, stopFast } from './Fasting'

export type Pick = (food: Food, grams: number, amount: number, unit: string) => void
type Tab = 'All' | 'Favorites' | 'Custom' | 'Fast Food' | 'Recent'

export function SearchScreen({ group = 'Uncategorized', onPick }: { group?: MealGroup; onPick?: Pick }) {
  const nav = useNav()
  const s = useSettings()
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('All')
  const [usda, setUsda] = useState<Food[]>([])
  const [branded, setBranded] = useState<Food[]>([])
  const [err, setErr] = useState('')
  const local = useLiveQuery(() => db.foods.toArray(), []) ?? []
  const meals = useLiveQuery(() => db.meals.toArray(), []) ?? []

  useEffect(() => {
    if (!q.trim()) { setUsda([]); setBranded([]); return }
    let live = true
    searchUSDA(q).then(r => live && setUsda(r))
    setErr('')
    const t = setTimeout(() => searchBranded(q, s.apiKey).then(r => live && setBranded(r)).catch(e => live && setErr(e.message)), 450)
    return () => { live = false; clearTimeout(t) }
  }, [q, s.apiKey])

  const recent = useMemo(() => local.filter(f => f.used).sort((a, b) => b.used! - a.used!).slice(0, 40), [local])
  const favs = local.filter(f => f.fav)
  const mine = local.filter(f => f.source === 'Custom' || f.source === 'Recipe')
  const ff = local.filter(f => f.source === 'Fast Food')
  const filt = (l: Food[]) => (q.trim() ? matchLocal(l, q) : l)
  const mealHit = (m: Meal) => !q.trim() || matchLocal([{ name: m.name } as Food], q).length > 0

  let foods: Food[] = [], mealRows: Meal[] = []
  if (tab === 'All') {
    if (q.trim()) { const seen = new Set<string>(); foods = [...filt(local), ...usda, ...branded].filter(f => !seen.has(f.id) && seen.add(f.id)); mealRows = meals.filter(mealHit) }
    else { foods = [...favs, ...recent.filter(f => !f.fav)]; mealRows = meals.filter(m => m.fav) }
  }
  if (tab === 'Favorites') { foods = filt(favs); mealRows = meals.filter(m => m.fav && mealHit(m)) }
  if (tab === 'Custom') { foods = filt(mine); mealRows = meals.filter(m => !m.ff && mealHit(m)) }
  if (tab === 'Fast Food') { foods = filt(ff); mealRows = meals.filter(m => m.ff && mealHit(m)) }
  if (tab === 'Recent') foods = filt(recent)

  const open = (f: Food) => { cacheFood(f); nav.push(<FoodDetail food={f} group={group} onPick={onPick} />, { modal: true }) }
  const logMealNow = async (m: Meal) => {
    if (onPick) { nav.toast('Meals cannot be added inside a recipe'); return }
    await askStopFast(s.fasting.askStop)
    await logMeal(m, nav.date, group); nav.toast(`Logged ${m.name}`); nav.pop()
  }

  return <>
    <div className="searchbar">
      <button className="ib" aria-label="Close" onClick={nav.pop}><Icon n="x" /></button>
      <div className="box"><Icon n="search" /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search all foods…" enterKeyHint="search" /></div>
      <button className="ib" aria-label="Scan barcode" onClick={() => nav.push(<BarcodeScreen group={group} onPick={onPick} />, { modal: true })}><Icon n="barcode" /></button>
    </div>
    <div className="chips">{(['All', 'Favorites', 'Custom', 'Fast Food', 'Recent'] as Tab[]).map(t => <button key={t} className={'chip' + (tab === t ? ' on' : '')} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div className="page">
      {tab === 'Fast Food' && !onPick && <button className="result" onClick={() => nav.push(<FastFoodHome />, { modal: true })}><Icon n="burger" /><div className="grow" style={{ flex: 1 }}><div className="name">Open Fast Food Meal Maker</div><div className="sub">Build an order and log it</div></div><Icon n="chevR" size={18} /></button>}
      {!q.trim() && tab === 'All' && <div className="sheet-title">Favorites & recent</div>}
      {mealRows.map(m => <button key={'m' + m.id} className="result" onClick={() => logMealNow(m)}>
        <div style={{ flex: 1, minWidth: 0 }}><div className="name ell">{m.name}</div><div className="sub">{m.items.length} items · {fmt(sum(m.items.map(i => i.n)).energy)} kcal · tap to log</div></div>
        <span className={'tag' + (m.ff ? ' ff' : '')}>{m.ff ? 'Fast Food' : 'Meal'}</span>
      </button>)}
      {foods.map(f => <button key={f.id} className="result" onClick={() => open(f)}>
        <div style={{ flex: 1, minWidth: 0 }}><div className="name">{f.name}</div><div className="sub ell">{f.servings[0]?.label}</div></div>
        <span className={'tag' + (f.source === 'Fast Food' ? ' ff' : '')}>{SOURCE_TAG[f.source]}</span>
      </button>)}
      {q.trim() && tab === 'All' && !s.apiKey && <div className="empty tiny">Add your USDA API key in More → Data to also search branded foods.</div>}
      {err && <div className="empty tiny warn">{err}</div>}
      {q.trim() && !foods.length && !mealRows.length && <div className="empty">No matches.<br /><button className="link" onClick={() => nav.push(<CustomFoodScreen />)}>Create custom food</button></div>}
      {!q.trim() && !foods.length && !mealRows.length && <div className="empty">Nothing here yet. Search above to find foods.</div>}
    </div>
  </>
}

export async function askStopFast(ask: boolean) {
  const f = await activeFast()
  if (f && ask && confirm('You are fasting. End your fast now?')) await stopFast()
}

// ---------- food detail ----------
export function FoodDetail({ food, entry, group = 'Uncategorized', onPick }: { food: Food; entry?: Entry; group?: MealGroup; onPick?: Pick }) {
  const nav = useNav()
  const s = useSettings()
  const units = unitOptions(food)
  const startUnit = entry ? Math.max(0, units.findIndex(u => u.label === entry.unit)) : 0
  const [unit, setUnit] = useState(startUnit)
  const [amount, setAmount] = useState<number | undefined>(entry?.amount ?? 1)
  const [grp, setGrp] = useState<MealGroup>(entry?.group ?? group)
  const [time, setTime] = useState(() => { const d = new Date(entry?.time ?? Date.now()); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` })
  const [showAll, setShowAll] = useState(false)
  const fav = useLiveQuery(() => db.foods.get(food.id), [food.id])?.fav ?? food.fav
  const [date, setDate] = useState(entry?.date ?? nav.date)
  const grams = (amount ?? 0) * units[unit].g
  const n: Nut = scale(food.nutrients, grams / food.base)
  const t = targetsOf(s)
  const count = Object.keys(food.nutrients).length

  const save = async () => {
    if (!amount) return
    const [hh, mm] = time.split(':').map(Number)
    const when = new Date(date + 'T00:00'); when.setHours(hh, mm)
    if (onPick) { onPick(food, grams, amount, units[unit].label); nav.pop(); nav.pop(); return }
    if (entry) { await db.entries.update(entry.id!, { amount, unit: units[unit].label, grams, n, group: grp, date, time: when.getTime() }); nav.pop(); return }
    await askStopFast(s.fasting.askStop)
    await logFood(food, grams, amount, units[unit].label, date, grp, when.getTime())
    nav.popAll(); nav.setDate(date); nav.toast(`Added ${food.name}`)
  }
  const more = () => nav.sheet([
    ...(food.source === 'Custom' ? [{ label: 'Edit Custom Food', icon: 'edit' as const, onClick: () => nav.push(<CustomFoodScreen food={food} />) }] : []),
    ...(food.source === 'Custom' || food.source === 'Recipe' ? [{ label: 'Delete Food', icon: 'trash' as const, danger: true, onClick: async () => { if (confirm(`Delete ${food.name}? Diary entries stay.`)) { await db.foods.delete(food.id); nav.pop() } } }] : []),
    { label: 'Copy nutrition as text', icon: 'copy', onClick: () => navigator.clipboard?.writeText(NUTRIENTS.filter(d => n[d.id] != null).map(d => `${d.name}: ${fmt(n[d.id], d.unit)}`).join('\n')).then(() => nav.toast('Copied')) },
  ])

  return <>
    <div className="top">
      <button className="ib" aria-label="Close" onClick={nav.pop}><Icon n="x" /></button>
      <div className="title flex" style={{ justifyContent: 'center' }}>
        <button className="ib" aria-label="Favorite" style={{ color: fav ? 'var(--warn)' : 'var(--muted)' }} onClick={async () => { await cacheFood(food); await db.foods.update(food.id, { fav: fav ? 0 : 1 }) }}><Icon n="star" fill={!!fav} size={22} /></button>
        <span className="ell">{food.name}</span>
      </div>
      <button className="ib" aria-label="More" onClick={more}><Icon n="dots" /></button>
    </div>
    <div className="page">
      <div className="card flush">
        <div className="input-row"><label>Amount</label><NumIn value={amount} onChange={setAmount} /></div>
        <div className="input-row"><label>Serving Size</label>
          <select value={unit} onChange={e => setUnit(+e.target.value)}>{units.map((u, i) => <option key={i} value={i}>{u.label}{u.approx ? ' (≈ water density)' : ''}</option>)}</select></div>
        {!onPick && <>
          <div className="input-row"><label>Date</label><input type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} style={{ width: 160 }} /></div>
          <div className="input-row"><label>Timestamp</label><input type="time" value={time} onChange={e => setTime(e.target.value)} style={{ width: 130 }} /></div>
          <div className="input-row"><label>Group</label><select value={grp} onChange={e => setGrp(e.target.value as MealGroup)}>{MEAL_GROUPS.map(g => <option key={g}>{g}</option>)}</select></div>
        </>}
        <div className="pad center sub">
          <div><b style={{ color: 'var(--text)' }}>{count}</b> Listed Nutrients</div>
          <div>Data Source: {food.source}{food.brand ? ` · ${food.brand}` : ''}{food.barcode ? ` · UPC ${food.barcode}` : ''}</div>
          {!food.noGrams && <div>Nutritional Information per {amt(amount, units[unit].label)} — {fmt(grams)} g</div>}
          {food.tag && <div><span className="tag ff">{food.tag}</span></div>}
        </div>
      </div>
      <div className="card"><h2>Macronutrient Targets</h2>
        <MacroBar name="Energy" value={n.energy ?? 0} target={t.energy} unit="kcal" color="var(--energy)" right="pct" />
        <MacroBar name="Protein" value={n.protein ?? 0} target={t.protein} unit="g" color="var(--protein)" right="pct" />
        <MacroBar name="Net Carbs" value={n.netCarbs ?? 0} target={t.netCarbs} unit="g" color="var(--netCarbs)" right="pct" />
        <MacroBar name="Fat" value={n.fat ?? 0} target={t.fat} unit="g" color="var(--fat)" right="pct" /></div>
      <div className="card">
        <button className="between" style={{ width: '100%', minHeight: 44 }} onClick={() => setShowAll(!showAll)}><h2 style={{ margin: 0 }}>All Nutrients</h2><Icon n={showAll ? 'chevU' : 'chevD'} size={20} /></button>
        {showAll && <NutrientList n={n} ranges={t.ranges} />}
      </div>
      <div className="sticky-bottom"><button className="btn fill block" onClick={save} disabled={!amount}>{onPick ? 'Add Ingredient' : entry ? 'Save Changes' : 'Add to Diary'}</button></div>
    </div>
  </>
}

export function NutrientList({ n, ranges }: { n: Nut; ranges: Record<string, { min?: number; max?: number }> }) {
  return <>{GROUPS.map(g => <div key={g}>
    <h3>{g}</h3>
    {NUTRIENTS.filter(d => d.group === g).map(d => {
      const rg = ranges[d.id], tg = rg?.min ?? rg?.max, v = n[d.id]
      const over = rg?.max != null && (v ?? 0) > rg.max
      return <div key={d.id} style={{ padding: '6px 0', paddingLeft: (d.indent ?? 0) * 12 }}>
        <div className="between"><span>{d.name}{d.id === 'energy' ? ' (Consumed)' : ''} <span className="tiny">{v == null ? '- No Data' : `- ${fmt(v, d.unit)}${tg ? ` / ${fmt(tg, d.unit)}` : ''}`}</span></span><span className={'tiny' + (over ? ' danger' : '')}>{tg ? `${Math.round(((v ?? 0) / tg) * 100)}%` : fmt(v ?? 0, d.unit)}</span></div>
        {tg ? <Bar pct={(v ?? 0) / tg} color={over ? 'var(--danger)' : 'var(--protein)'} /> : null}
      </div>
    })}
  </div>)}</>
}

// ---------- barcode ----------
export function BarcodeScreen({ group = 'Uncategorized', onPick }: { group?: MealGroup; onPick?: Pick }) {
  const nav = useNav()
  const s = useSettings()
  const video = useRef<HTMLVideoElement>(null)
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('Point the camera at a barcode')
  const [notFound, setNotFound] = useState<string | null>(null)
  const busy = useRef(false)

  const lookup = async (c: string) => {
    if (busy.current) return
    busy.current = true; setStatus(`Looking up ${c}…`); setNotFound(null)
    try {
      const f = await lookupBarcode(c, s.apiKey)
      if (f) { nav.pop(); nav.push(<FoodDetail food={f} group={group} onPick={onPick} />, { modal: true }) }
      else { setNotFound(c); setStatus('Not found in USDA or Open Food Facts') }
    } catch { setStatus(navigator.onLine ? 'Lookup failed. Try again.' : 'You are offline. Barcode lookup needs internet.'); }
    busy.current = false
  }

  useEffect(() => {
    let controls: IScannerControls | undefined
    const reader = new BrowserMultiFormatReader()
    reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, r => { if (r && !busy.current) lookup(r.getText()) })
      .then(c => { controls = c }).catch(() => setStatus('Camera unavailable. Type the number below.'))
    return () => controls?.stop()
  }, [])

  return <Page title="Scan Barcode" left={<button className="ib" aria-label="Close" onClick={nav.pop}><Icon n="x" /></button>}>
    <div style={{ background: '#000', aspectRatio: '4/3', position: 'relative' }}>
      <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <div style={{ position: 'absolute', left: '12%', right: '12%', top: '45%', height: 2, background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }} />
    </div>
    <div className="pad center sub">{status}</div>
    {notFound && <div className="pad center"><button className="btn fill" onClick={() => { nav.pop(); nav.push(<CustomFoodScreen barcode={notFound} />) }}>Create custom food</button></div>}
    <div className="card flex">
      <input inputMode="numeric" placeholder="Type barcode number" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
      <button className="btn fill" disabled={code.length < 6} onClick={() => lookup(code)}>Look up</button>
    </div>
  </Page>
}

// ---------- custom food ----------
const LABEL = ['energy', 'fat', 'sfa', 'trans', 'cholesterol', 'sodium', 'carbs', 'fiber', 'sugars', 'addedSugars', 'protein', 'vitD', 'calcium', 'iron', 'potassium']
export function CustomFoodScreen({ food, barcode }: { food?: Food; barcode?: string }) {
  const nav = useNav()
  const per = food ? food.servings[0].g / food.base : 1
  const [name, setName] = useState(food?.name ?? '')
  const [brand, setBrand] = useState(food?.brand ?? '')
  const [label, setLabel] = useState(food?.servings[0]?.label ?? '1 serving')
  const [g, setG] = useState<number | undefined>(food?.servings[0]?.g ?? 100)
  const [code, setCode] = useState(food?.barcode ?? barcode ?? '')
  const [vals, setVals] = useState<Nut>(() => (food ? scale(food.nutrients, per) : {}))
  const [more, setMore] = useState(false)
  const save = async () => {
    if (!name.trim() || !g || vals.energy == null) { alert('Name, serving weight and energy are required'); return }
    const n: Nut = {}
    for (const k in vals) if (vals[k] != null && !isNaN(vals[k])) n[k] = vals[k]
    delete n.netCarbs; delete n.omega3; delete n.omega6
    const f: Food = { id: food?.id ?? `custom:${crypto.randomUUID()}`, name: name.trim(), brand: brand.trim() || undefined, source: 'Custom', base: g, nutrients: derive(n), servings: [{ label, g }], barcode: code || undefined }
    await cacheFood(f)
    nav.pop(); nav.toast('Custom food saved')
  }
  const field = (id: string) => { const d = NUTRIENTS.find(x => x.id === id)!; return <div className="input-row" key={id}><label style={{ paddingLeft: (d.indent ?? 0) * 10 }}>{d.name}</label><NumIn className="narrow" value={vals[id]} onChange={v => setVals(o => { const c = { ...o }; if (v == null) delete c[id]; else c[id] = v; return c })} placeholder="—" /><span className="sub" style={{ width: 34 }}>{d.unit}</span></div> }
  return <Page title={food ? 'Edit Custom Food' : 'Create Custom Food'} right={<button className="link" style={{ padding: '0 8px' }} onClick={save}>Save</button>}>
    <div className="card flush">
      <div className="input-row"><label>Name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="Required" /></div>
      <div className="input-row"><label>Brand</label><input value={brand} onChange={e => setBrand(e.target.value)} placeholder="Optional" /></div>
      <div className="input-row"><label>Serving name</label><input value={label} onChange={e => setLabel(e.target.value)} /></div>
      <div className="input-row"><label>Serving weight</label><NumIn className="narrow" value={g} onChange={setG} /><span className="sub" style={{ width: 34 }}>g</span></div>
      <div className="input-row"><label>Barcode</label><input inputMode="numeric" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Optional" /></div>
    </div>
    <h3 style={{ padding: '0 14px' }}>Nutrition facts per serving</h3>
    <div className="card flush">{LABEL.map(field)}</div>
    <div className="pad"><button className="link" onClick={() => setMore(!more)}>{more ? 'Hide' : 'Show'} all other nutrients</button></div>
    {more && <div className="card flush">{NUTRIENTS.filter(d => !LABEL.includes(d.id) && !['netCarbs', 'omega3', 'omega6'].includes(d.id)).map(d => field(d.id))}</div>}
    <div className="tiny pad">Leave a field blank if the label does not list it — it will show as "No Data", not 0.</div>
  </Page>
}
