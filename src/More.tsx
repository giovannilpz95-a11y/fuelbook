import { useRef, useState } from 'react'
import { db, DEFAULTS, exportBackup, importBackup, logWeight, saveSettings, targetsOf, today, useSettings, wIn, wOut, wU, type DashCard, type Settings, type SummaryPage } from './db'
import { ACTIVITY, bmi, bmr, expenditure, energyTarget, forecastDate, dri, profileReady, FALLBACK_KCAL, type Activity } from './calc'
import { GROUPS, NUTRIENTS, fmt } from './nutrients'
import { Icon, NumIn, NumRow, Page, Ring, Row, Seg, Toggle, ToggleRow, useNav } from './ui'
import { FastingScreen } from './Fasting'

export function MoreTab() {
  const nav = useNav()
  return <>
    <div className="top big"><div className="title">More</div></div>
    <div className="page">
      <div className="card flush">
        <Row icon="user" label="Profile" onClick={() => nav.push(<ProfileScreen />)} />
        <Row icon="target" label="Targets" onClick={() => nav.push(<TargetsScreen />)} />
        <Row icon="timer" label="Fasting" onClick={() => nav.push(<FastingScreen />)} />
        <Row icon="phone" label="Display" onClick={() => nav.push(<DisplayScreen />)} />
        <Row icon="data" label="Data" onClick={() => nav.push(<DataScreen />)} />
      </div>
      <div className="pad tiny center">Fuelbook · everything stays on this device · no accounts, no ads<br />Food data: USDA FoodData Central, Open Food Facts</div>
    </div>
  </>
}

// ---------- profile ----------
function ProfileScreen() {
  const s = useSettings()
  const p = s.profile
  const set = (patch: Partial<typeof p>) => saveSettings({ profile: { ...p, ...patch } })
  const ft = Math.floor(p.heightIn / 12), inch = +(p.heightIn - ft * 12).toFixed(1)
  const hasH = p.heightIn > 0
  return <Page title="Profile">
    {!profileReady(p) && <div className="banner"><span>Fill in your age, sex, weight and height to personalize your targets. Until then, energy uses a standard {FALLBACK_KCAL} kcal.</span></div>}
    <div className="card flush">
      <NumRow label="Age" value={p.age || undefined} onChange={v => v && set({ age: Math.round(v) })} unit="yrs" />
      <div className="input-row"><label>Sex</label><div style={{ width: 170 }}><Seg value={p.sex} options={[['male', 'Male'], ['female', 'Female']]} onChange={v => set({ sex: v })} /></div></div>
      <NumRow label="Weight" sub="Saving logs today's weight" value={p.weightLb ? +wOut(p.weightLb, s).toFixed(1) : undefined} onChange={v => v && logWeight(today(), wIn(v, s))} unit={wU(s)} />
      {s.units === 'metric'
        ? <NumRow label="Height" value={hasH ? Math.round(p.heightIn * 2.54) : undefined} onChange={v => v && set({ heightIn: v / 2.54 })} unit="cm" />
        : <div className="input-row"><label>Height</label>
          <NumIn className="narrow" value={hasH ? ft : undefined} onChange={v => v != null && set({ heightIn: v * 12 + (hasH ? inch : 0) })} /><span className="sub">ft</span>
          <NumIn className="narrow" value={hasH ? inch : undefined} onChange={v => v != null && set({ heightIn: (hasH ? ft : 0) * 12 + v })} /><span className="sub">in</span></div>}
      <Row label="Body Mass Index (BMI)" value={fmt(bmi(p))} />
      <NumRow label="Body Fat" sub="Optional · enables Katch-McArdle" value={p.bodyFat} onChange={v => set({ bodyFat: v })} unit="%" />
    </div>
  </Page>
}

// ---------- targets ----------
function TargetsScreen() {
  const nav = useNav()
  return <Page title="Targets">
    <div className="card flush">
      <Row label="Weight Goal" onClick={() => nav.push(<WeightGoalScreen />)} />
      <Row label="Macro & Energy Targets" onClick={() => nav.push(<MacroScreen />)} />
      <Row label="Energy Expenditure" onClick={() => nav.push(<ExpenditureScreen />)} />
      <Row label="Nutrient Targets" onClick={() => nav.push(<NutrientTargetsScreen />)} />
      <Row label="Nutrition Score" onClick={() => nav.push(<ScoreSettings />)} />
    </div>
  </Page>
}

const RATES: [string, number, string][] = [['lose2', 2, 'Lose 2 lbs / week'], ['lose1.5', 1.5, 'Lose 1.5 lbs / week'], ['lose1', 1, 'Lose 1 lb / week'], ['lose0.5', 0.5, 'Lose 0.5 lb / week'], ['maintain', 0, 'Maintain'], ['gain0.5', 0.5, 'Gain 0.5 lb / week'], ['gain1', 1, 'Gain 1 lb / week'], ['gain1.5', 1.5, 'Gain 1.5 lbs / week'], ['gain2', 2, 'Gain 2 lbs / week']]
function WeightGoalScreen() {
  const s = useSettings()
  const g = s.goal, p = s.profile
  const lose = g.goalLb < p.weightLb
  const cur = !g.rateLb ? 'maintain' : `${lose ? 'lose' : 'gain'}${g.rateLb}`
  const f = forecastDate(p, g)
  const t = energyTarget(p, g)
  const b = bmr(p, g.bmr)
  const wrongWay = g.rateLb && ((cur.startsWith('lose') && !lose) || (cur.startsWith('gain') && lose))
  return <Page title="Weight Goal">
    <h3 style={{ padding: '0 14px' }}>Goal Overview</h3>
    <div className="grid2" style={{ padding: '0 10px' }}>
      <div className="card center" style={{ margin: 0 }}><Icon n="scale" size={28} /><div className="sub">Weight Goal</div><b>{g.goalLb ? `${fmt(wOut(g.goalLb, s))} ${wU(s)}` : 'Not set'}</b></div>
      <div className="card center" style={{ margin: 0 }}><Icon n="target" size={28} /><div className="sub">Goal Forecast</div><b>{f ? f.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</b></div>
    </div>
    <h3 style={{ padding: '0 14px' }}>Settings</h3>
    <div className="card flush">
      <NumRow label="Current Weight" value={p.weightLb ? +wOut(p.weightLb, s).toFixed(1) : undefined} onChange={v => v && logWeight(today(), wIn(v, s))} unit={wU(s)} />
      <NumRow label="Weight Goal" value={g.goalLb ? +wOut(g.goalLb, s).toFixed(1) : undefined} onChange={v => v && saveSettings({ goal: { ...g, goalLb: wIn(v, s) } })} unit={wU(s)} />
      <div className="input-row"><label>Goal Rate</label>
        <select value={cur} onChange={e => { const r = RATES.find(x => x[0] === e.target.value)!; saveSettings({ goal: { ...g, rateLb: r[1] } }) }}>{RATES.map(r => <option key={r[0]} value={r[0]}>{r[2]}</option>)}</select></div>
      <Row label="Energy Target" value={`${fmt(t)} kcal`} />
    </div>
    {wrongWay ? <div className="banner"><span>Your goal weight is {lose ? 'below' : 'above'} your current weight, so the rate is applied as {lose ? 'a loss' : 'a gain'}.</span></div> : null}
    {t < b && <div className="banner" style={{ background: '#ffe3b0' }}><span>⚠️ Your energy target ({fmt(t)} kcal) is below your BMR ({fmt(b)} kcal). Consider a slower rate.</span></div>}
    <div className="banner"><span>As your weight changes, your energy target and macros update automatically. Log your weight regularly.</span></div>
  </Page>
}

function MacroScreen() {
  const s = useSettings()
  const m = s.macros
  const set = (patch: Partial<typeof m>) => saveSettings({ macros: { ...m, ...patch } })
  const t = targetsOf(s)
  const [breakdown, setBreakdown] = useState(false)
  const ex = expenditure(s.profile, s.goal)
  const pctTotal = m.ratios.p + m.ratios.c + m.ratios.f
  const line = (name: string, color: string, g: number, kcalPerG: number, input: React.ReactNode) =>
    <div className="input-row"><span style={{ color }}>●</span><label>{name} <span className="sub">{fmt(g)} g</span></label><span className="sub">{fmt(g * kcalPerG)} kcal</span>{input}</div>
  return <Page title="Macro & Energy Targets">
    <h3 style={{ padding: '0 14px' }}>Energy Target</h3>
    <div className="card center"><div className="sub">Energy Target</div><b style={{ fontSize: 22 }}>{fmt(t.energy)} kcal</b>
      <div><button className="link" onClick={() => setBreakdown(!breakdown)}>{breakdown ? 'HIDE' : 'SHOW'} BREAKDOWN</button></div>
      {breakdown && <div style={{ textAlign: 'left' }}>
        <div className="between"><span>BMR</span><span>{fmt(ex.bmr)} kcal</span></div>
        <div className="between"><span>Adjusted Baseline Activity</span><span>{fmt(ex.activity)} kcal</span></div>
        <div className="between"><span>Weight goal adjustment</span><span>{fmt(t.energy - ex.bmr - ex.activity)} kcal</span></div>
      </div>}
    </div>
    <div className="card flush"><NumRow label="Manual energy target" sub="Leave blank to use your weight goal" value={s.goal.energyOverride} onChange={v => saveSettings({ goal: { ...s.goal, energyOverride: v || undefined } })} unit="kcal" /></div>
    <h3 style={{ padding: '0 14px' }}>Macro Targets</h3>
    <div className="card"><div className="sub" style={{ marginBottom: 6 }}>Set macros using</div><Seg value={m.mode} options={[['ratios', 'Ratios'], ['fixed', 'Fixed'], ['keto', 'Keto']]} onChange={v => set({ mode: v })} /></div>
    <div className="card flush">
      {m.mode === 'ratios' && <>
        {line('Protein', 'var(--protein)', t.protein, 4, <><NumIn className="narrow" value={m.ratios.p} onChange={v => v != null && set({ ratios: { ...m.ratios, p: v } })} /><span>%</span></>)}
        {line('Net Carbs', 'var(--netCarbs)', t.netCarbs, 4, <><NumIn className="narrow" value={m.ratios.c} onChange={v => v != null && set({ ratios: { ...m.ratios, c: v } })} /><span>%</span></>)}
        {line('Fat', 'var(--fat)', t.fat, 9, <><NumIn className="narrow" value={m.ratios.f} onChange={v => v != null && set({ ratios: { ...m.ratios, f: v } })} /><span>%</span></>)}
        <Row label="Percent Total" value={<b className={pctTotal !== 100 ? 'warn' : ''}>{fmt(pctTotal)} %</b>} />
      </>}
      {m.mode === 'fixed' && <>
        {line('Protein', 'var(--protein)', t.protein, 4, m.proteinPerLb ? <span className="sub">by weight</span> : <><NumIn className="narrow" value={m.fixed.p} onChange={v => v != null && set({ fixed: { ...m.fixed, p: v } })} /><span>g</span></>)}
        {line('Net Carbs', 'var(--netCarbs)', t.netCarbs, 4, <><NumIn className="narrow" value={m.fixed.c} onChange={v => v != null && set({ fixed: { ...m.fixed, c: v } })} /><span>g</span></>)}
        {line('Fat', 'var(--fat)', t.fat, 9, <><NumIn className="narrow" value={m.fixed.f} onChange={v => v != null && set({ fixed: { ...m.fixed, f: v } })} /><span>g</span></>)}
      </>}
      {m.mode === 'keto' && <>
        {line('Net Carbs', 'var(--netCarbs)', t.netCarbs, 4, <><NumIn className="narrow" value={m.keto.c} onChange={v => v != null && set({ keto: { ...m.keto, c: v } })} /><span>g</span></>)}
        {line('Protein', 'var(--protein)', t.protein, 4, m.proteinPerLb ? <span className="sub">by weight</span> : <><NumIn className="narrow" value={m.keto.p} onChange={v => v != null && set({ keto: { ...m.keto, p: v } })} /><span>g</span></>)}
        {line('Fat (fills the rest)', 'var(--fat)', t.fat, 9, <span />)}
      </>}
      {m.mode !== 'ratios' && <NumRow label="Protein per lb of body weight" sub="Optional · protein follows your weight" value={m.proteinPerLb} onChange={v => set({ proteinPerLb: v || undefined })} unit="g/lb" />}
      <Row label="Energy Target" sub={s.goal.energyOverride ? 'Set manually' : 'Calculated from your Weight Goal'} value={`${fmt(t.energy)} kcal`} />
    </div>
    {m.mode !== 'ratios' && Math.abs(t.protein * 4 + t.netCarbs * 4 + t.fat * 9 - t.energy) > 50 && <div className="pad sub warn">Macros add up to {fmt(t.protein * 4 + t.netCarbs * 4 + t.fat * 9)} kcal vs. a {fmt(t.energy)} kcal target.</div>}
  </Page>
}

function ExpenditureScreen() {
  const s = useSettings()
  const g = s.goal
  const ex = expenditure(s.profile, g)
  return <Page title="Energy Expenditure">
    <h3 style={{ padding: '0 14px' }}>Baseline Expenditure</h3>
    <div className="card flush">
      <div className="input-row"><label>Baseline Activity Level</label><select value={g.activity} onChange={e => saveSettings({ goal: { ...g, activity: e.target.value as Activity } })}>{Object.entries(ACTIVITY).map(([k, [n, mult]]) => <option key={k} value={k}>{n} (×{mult})</option>)}</select></div>
      <Row label="Adjusted Baseline Activity" value={`${fmt(ex.activity)} kcal`} />
      <div className="input-row"><label>Basal Metabolic Rate (BMR)</label><select value={g.bmr} onChange={e => saveSettings({ goal: { ...g, bmr: e.target.value as 'mifflin' | 'katch' } })}><option value="mifflin">Mifflin-St Jeor</option><option value="katch" disabled={s.profile.bodyFat == null}>Katch-McArdle{s.profile.bodyFat == null ? ' (set body fat)' : ''}</option></select></div>
      <Row label="BMR" value={`${fmt(ex.bmr)} kcal`} />
    </div>
    <h3 style={{ padding: '0 14px' }}>Customized Expenditure</h3>
    <div className="card flush"><ToggleRow label="Thermic Effect of Food (TEF)" sub="Adds 10% of the calories you eat to expenditure" on={g.tef} onChange={v => saveSettings({ goal: { ...g, tef: v } })} /></div>
    <h3 style={{ padding: '0 14px' }}>Expenditure Overview</h3>
    <div className="card"><div className="between"><b>Expenditure</b><Ring pct={1} color="var(--fat)" size={90}><b>{Math.round(ex.total)}</b><div className="tiny">kcal</div></Ring></div>
      <div className="between"><span>BMR</span><span className="sub">{fmt(ex.bmr)} kcal · {Math.round((ex.bmr / ex.total) * 100)}%</span></div>
      <div className="between"><span>Adjusted Baseline Activity</span><span className="sub">{fmt(ex.activity)} kcal · {Math.round((ex.activity / ex.total) * 100)}%</span></div>
      {g.tef && <div className="between"><span>Thermic Effect of Food</span><span className="sub">10% of today’s intake</span></div>}
    </div>
  </Page>
}

function NutrientTargetsScreen() {
  const s = useSettings()
  const t = targetsOf(s)
  const base = dri(s.profile)
  const set = (id: string, k: 'min' | 'max', v: number | undefined) => saveSettings({ overrides: { ...s.overrides, [id]: { ...s.overrides[id], [k]: v } } })
  return <Page title="Nutrient Targets" right={<button className="link" style={{ padding: '0 8px' }} onClick={() => confirm('Reset all nutrient targets to DRI defaults?') && saveSettings({ overrides: {} })}>Reset</button>}>
    <div className="pad sub">Defaults are the DRI values for {s.profile.age && s.profile.sex ? `a ${s.profile.age}-year-old ${s.profile.sex}` : 'an adult (fill in your Profile to personalize)'}. Energy and macros come from Macro & Energy Targets. Leave a field blank for no target.</div>
    {GROUPS.map(g => <div key={g}><h3 style={{ padding: '0 14px' }}>{g}</h3><div className="card flush">
      {NUTRIENTS.filter(d => d.group === g && !['energy', 'protein', 'netCarbs', 'fat'].includes(d.id)).map(d => <div key={d.id} className="input-row">
        <label style={{ paddingLeft: (d.indent ?? 0) * 10 }}>{d.name}<div className="tiny">{d.unit}{s.overrides[d.id] ? ' · edited' : base[d.id] ? ' · DRI' : ''}</div></label>
        <NumIn className="narrow" placeholder="min" value={t.ranges[d.id]?.min} onChange={v => set(d.id, 'min', v)} />
        <NumIn className="narrow" placeholder="max" value={t.ranges[d.id]?.max} onChange={v => set(d.id, 'max', v)} />
      </div>)}
    </div></div>)}
  </Page>
}

function ScoreSettings() {
  const s = useSettings()
  const t = targetsOf(s)
  const keys = Object.keys(t.ranges).filter(k => (t.ranges[k].min ?? 0) > 0)
  return <Page title="Nutrition Score">
    <div className="pad sub">Score = average over the checked targets of consumed ÷ target, each capped at 100%.</div>
    <div className="card flush">{NUTRIENTS.filter(d => keys.includes(d.id)).map(d => <div key={d.id} className="row"><div className="grow">{d.name}</div>
      <Toggle label={d.name} on={!s.scoreExclude.includes(d.id)} onChange={on => saveSettings({ scoreExclude: on ? s.scoreExclude.filter(x => x !== d.id) : [...s.scoreExclude, d.id] })} /></div>)}</div>
  </Page>
}

// ---------- display ----------
const CARD_NAMES: Record<DashCard, string> = { macros: 'Macro Targets Average', weightGoal: 'Weight Goal', weightChart: 'Weight Change', streak: 'Streak', energy: 'Energy History', fasting: 'Fasting' }
const PAGE_NAMES: Record<SummaryPage, string> = { energy: 'Energy Summary', macros: 'Macro Targets', highlight: 'Highlighted Nutrients', score: 'Nutrition Score' }
function OrderPicker<T extends string>({ all, on, names, save }: { all: T[]; on: T[]; names: Record<T, string>; save: (v: T[]) => void }) {
  const list = [...on, ...all.filter(x => !on.includes(x))]
  const move = (x: T, d: number) => { const i = on.indexOf(x), j = i + d; if (i < 0 || j < 0 || j >= on.length) return; const c = [...on];[c[i], c[j]] = [c[j], c[i]]; save(c) }
  return <div className="card flush">{list.map(x => <div key={x} className="row">
    <div className="grow">{names[x]}</div>
    {on.includes(x) && <><button className="ib" aria-label="Move up" onClick={() => move(x, -1)}><Icon n="chevU" size={20} /></button><button className="ib" aria-label="Move down" onClick={() => move(x, 1)}><Icon n="chevD" size={20} /></button></>}
    <Toggle label={names[x]} on={on.includes(x)} onChange={v => save(v ? [...on, x] : on.filter(y => y !== x))} />
  </div>)}</div>
}
function DisplayScreen() {
  const s = useSettings()
  const color = (k: keyof Settings['colors'], label: string) => <div className="row" key={k}><div className="grow">{label}</div><input type="color" value={s.colors[k]} onChange={e => saveSettings({ colors: { ...s.colors, [k]: e.target.value } })} aria-label={label} /></div>
  return <Page title="Display">
    <h3 style={{ padding: '0 14px' }}>Theme</h3>
    <div className="card"><Seg value={s.theme} options={[['navy', 'Navy'], ['black', 'True Black']]} onChange={v => saveSettings({ theme: v })} /></div>
    <div className="card flush">
      {color('accent', 'Accent')}{color('link', 'Links')}{color('energy', 'Energy bar')}{color('protein', 'Protein bar')}{color('netCarbs', 'Net Carbs bar')}{color('fat', 'Fat bar')}
      <button className="row tap" style={{ color: 'var(--link)' }} onClick={() => saveSettings({ colors: DEFAULTS.colors })}>Reset colors</button>
    </div>
    <h3 style={{ padding: '0 14px' }}>Units</h3>
    <div className="card"><Seg value={s.units} options={[['imperial', 'Imperial (lbs, fl oz, ft/in)'], ['metric', 'Metric']]} onChange={v => saveSettings({ units: v })} /></div>
    <h3 style={{ padding: '0 14px' }}>Diary summary pages</h3>
    <OrderPicker all={['energy', 'macros', 'highlight', 'score'] as SummaryPage[]} on={s.summaryPages} names={PAGE_NAMES} save={v => saveSettings({ summaryPages: v })} />
    <h3 style={{ padding: '0 14px' }}>Dashboard cards</h3>
    <OrderPicker all={Object.keys(CARD_NAMES) as DashCard[]} on={s.dashCards} names={CARD_NAMES} save={v => saveSettings({ dashCards: v })} />
    <h3 style={{ padding: '0 14px' }}>Highlighted nutrients</h3>
    <div className="card flush">{s.highlighted.map((id, i) => <div key={i} className="input-row"><label>Slot {i + 1}</label>
      <select value={id} onChange={e => { const h = [...s.highlighted]; h[i] = e.target.value; saveSettings({ highlighted: h }) }}>{NUTRIENTS.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></div>)}</div>
    <div style={{ height: 20 }} />
  </Page>
}

// ---------- data ----------
function DataScreen() {
  const s = useSettings()
  const nav = useNav()
  const file = useRef<HTMLInputElement>(null)
  const [key, setKey] = useState(s.apiKey)
  const last = s.lastBackup ? new Date(s.lastBackup).toLocaleDateString() : 'never'
  return <Page title="Data">
    <h3 style={{ padding: '0 14px' }}>Backup</h3>
    <div className="card">
      <div className="sub" style={{ marginBottom: 10 }}>Everything is stored only on this phone. Back up weekly and save the file to iCloud Drive or Files. Last backup: <b>{last}</b></div>
      <div className="flex"><button className="btn fill" onClick={() => exportBackup().then(() => nav.toast('Backup ready'))}>Export Backup</button>
        <button className="btn" onClick={() => file.current?.click()}>Import Backup</button></div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = ''
        if (!f || !confirm('Importing replaces ALL data on this device with the backup. Continue?')) return
        try { await importBackup(f); nav.toast('Backup restored') } catch (err) { alert((err as Error).message) }
      }} />
    </div>
    <h3 style={{ padding: '0 14px' }}>USDA API key</h3>
    <div className="card">
      <div className="sub" style={{ marginBottom: 8 }}>For branded foods and barcode lookups. Get a free key at <a href="https://api.data.gov/signup/" target="_blank" rel="noreferrer">api.data.gov</a>. Stored only on this device.</div>
      <div className="flex"><input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder="Paste your api.data.gov key" /><button className="btn fill" onClick={() => saveSettings({ apiKey: key.trim() }).then(() => nav.toast('Key saved'))}>Save</button></div>
    </div>
    <h3 style={{ padding: '0 14px' }}>Fast food</h3>
    <div className="card flush"><NumRow label="Sales tax" value={s.taxPct} onChange={v => v != null && saveSettings({ taxPct: v })} unit="%" /></div>
    <h3 style={{ padding: '0 14px' }}>Cache</h3>
    <div className="card flush">
      <button className="row tap" onClick={async () => {
        if (!confirm('Remove cached foods you have not logged or favorited? Your diary, custom foods and recipes stay.')) return
        const n = await db.foods.filter(f => !f.fav && !f.used && f.source !== 'Custom' && f.source !== 'Recipe').delete()
        nav.toast(`Removed ${n} cached foods`)
      }}>Clear food cache</button>
      <button className="row tap danger" onClick={async () => {
        if (!confirm('Erase ALL data on this device? This cannot be undone unless you have a backup.')) return
        await Promise.all(db.tables.map(t => t.clear())); nav.toast('All data erased')
      }}>Erase all data</button>
    </div>
  </Page>
}

