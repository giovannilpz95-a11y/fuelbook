import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, cacheFood, logMeal, targetsOf, today, totalsFor, useSettings, MEAL_GROUPS, type Food, type Ingredient, type Meal, type MealGroup, type Repeat } from './db'
import { allUSDA, loadUSDA, matchIngredient, unitOptions } from './fooddata'
import { NBY, NUTRIENTS, fmt, scale, sum, derive } from './nutrients'
import { Icon, NumIn, Page, Row, Seg, SwipeRow, useNav } from './ui'
import { SearchScreen, FoodDetail, CustomFoodScreen, type Pick } from './Search'
import { FastFoodHome } from './FastFood'
import { parseLine } from './parse'

export function FoodsTab() {
  const nav = useNav()
  const card = (icon: 'meal' | 'recipe' | 'foods' | 'repeat' | 'bulb' | 'search' | 'burger', title: string, sub: string, open: () => void, actions?: React.ReactNode) =>
    <div className="card">
      <button className="flex" style={{ width: '100%', textAlign: 'left', alignItems: 'flex-start' }} onClick={open}>
        <span style={{ color: 'var(--accent)', marginTop: 2 }}><Icon n={icon} size={28} /></span>
        <div style={{ flex: 1 }}><b style={{ fontSize: 17 }}>{title}</b><div className="sub">{sub}</div></div><Icon n="chevR" size={18} />
      </button>
      {actions && <div className="flex" style={{ marginTop: 12 }}>{actions}</div>}
    </div>
  return <>
    <div className="top big"><div className="title">Foods</div>
      <button className="ib" aria-label="Search foods" onClick={() => nav.push(<SearchScreen />, { modal: true })}><Icon n="search" /></button>
      <button className="ib" aria-label="Create custom food" onClick={() => nav.push(<CustomFoodScreen />)}><Icon n="plus" /></button></div>
    <div className="page">
      {card('burger', 'Fast Food Meal Maker', 'Build orders like the chain apps: live price, calories, macros and value rankings.', () => nav.push(<FastFoodHome />, { modal: true }))}
      {card('meal', 'Custom Meals', 'Combine foods and recipes into one meal for one-tap logging.', () => nav.push(<MealList />), <button className="btn" onClick={() => nav.push(<MealEditor />)}>Create Meal</button>)}
      {card('recipe', 'Custom Recipes', 'Create recipes manually or paste an ingredient list.', () => nav.push(<RecipeList />),
        <><button className="btn" onClick={() => nav.push(<RecipeEditor />)}>Create Recipe</button><button className="btn ghost" onClick={() => nav.push(<RecipeEditor paste />)}>Paste Recipe</button></>)}
      {card('foods', 'Custom Foods', 'Add any item not in the database from its nutrition label.', () => nav.push(<CustomFoodList />), <button className="btn" onClick={() => nav.push(<CustomFoodScreen />)}>Create Food</button>)}
      {card('repeat', 'Repeat Items', 'Schedule foods and meals to add themselves on chosen weekdays.', () => nav.push(<RepeatList />))}
      {card('bulb', 'Suggest Food', 'Foods that best fill today’s remaining nutrient gaps.', () => nav.push(<SuggestScreen />))}
      {card('search', 'Nutrient Search', 'Find foods highest in a nutrient, per serving or per 100 kcal.', () => nav.push(<NutrientSearch />))}
      <div style={{ height: 16 }} />
    </div>
  </>
}

// ---------- lists ----------
function CustomFoodList() {
  const nav = useNav()
  const foods = useLiveQuery(() => db.foods.where('source').equals('Custom').toArray(), []) ?? []
  return <Page title="Custom Foods" right={<button className="ib" aria-label="New" onClick={() => nav.push(<CustomFoodScreen />)}><Icon n="plus" /></button>}>
    <div className="card flush">{foods.map(f => <SwipeRow key={f.id} onEdit={() => nav.push(<CustomFoodScreen food={f} />)} onDelete={() => confirm(`Delete ${f.name}?`) && db.foods.delete(f.id)} onTap={() => nav.push(<FoodDetail food={f} />, { modal: true })}>
      <div className="entry"><div className="grow"><div>{f.name}</div><div className="sub">{f.servings[0].label} · {fmt(scale(f.nutrients, f.servings[0].g / f.base).energy)} kcal</div></div></div></SwipeRow>)}</div>
    {!foods.length && <div className="empty">No custom foods yet.</div>}
  </Page>
}
function RecipeList() {
  const nav = useNav()
  const foods = useLiveQuery(() => db.foods.where('source').equals('Recipe').toArray(), []) ?? []
  return <Page title="Custom Recipes" right={<button className="ib" aria-label="New" onClick={() => nav.push(<RecipeEditor />)}><Icon n="plus" /></button>}>
    <div className="card flush">{foods.map(f => <SwipeRow key={f.id} onEdit={() => nav.push(<RecipeEditor recipe={f} />)} onDelete={() => confirm(`Delete ${f.name}?`) && db.foods.delete(f.id)} onTap={() => nav.push(<FoodDetail food={f} />, { modal: true })}>
      <div className="entry"><div className="grow"><div>{f.name}</div><div className="sub">{f.recipe?.items.length} ingredients · {f.recipe?.servings} servings · {fmt(f.nutrients.energy)} kcal/serving</div></div></div></SwipeRow>)}</div>
    {!foods.length && <div className="empty">No recipes yet.</div>}
    <div className="pad flex"><button className="btn" onClick={() => nav.push(<RecipeEditor />)}>Create Recipe</button><button className="btn ghost" onClick={() => nav.push(<RecipeEditor paste />)}>Paste Recipe</button></div>
  </Page>
}
function MealList() {
  const nav = useNav()
  const meals = useLiveQuery(() => db.meals.toArray(), []) ?? []
  const log = (m: Meal) => nav.sheet(MEAL_GROUPS.map(g => ({ label: g, onClick: async () => { await logMeal(m, nav.date, g); nav.toast(`Logged ${m.name}`) } })), `Log ${m.name} to`)
  return <Page title="Custom Meals" right={<button className="ib" aria-label="New" onClick={() => nav.push(<MealEditor />)}><Icon n="plus" /></button>}>
    <div className="card flush">{meals.map(m => <SwipeRow key={m.id} onEdit={() => nav.push(<MealEditor meal={m} />)} onDelete={() => confirm(`Delete ${m.name}?`) && db.meals.delete(m.id!)} onTap={() => log(m)}>
      <div className="entry"><div className="grow"><div className="flex">{m.name}{m.ff && <span className="tag ff">Fast Food · {m.ff.chain}</span>}</div><div className="sub">{m.items.length} items · {fmt(sum(m.items.map(i => i.n)).energy)} kcal{m.ff ? ` · $${m.ff.price.toFixed(2)}` : ''} · tap to log</div></div>
        <button className="ib" aria-label="Favorite" style={{ color: m.fav ? 'var(--warn)' : 'var(--dim)' }} onClick={e => { e.stopPropagation(); db.meals.update(m.id!, { fav: m.fav ? 0 : 1 }) }}><Icon n="star" fill={!!m.fav} size={20} /></button></div></SwipeRow>)}</div>
    {!meals.length && <div className="empty">No meals yet. Saved fast food orders also show here.</div>}
  </Page>
}

// ---------- ingredient list editor (shared by meals and recipes) ----------
function IngredientRows({ items, setItems }: { items: Ingredient[]; setItems: (f: (i: Ingredient[]) => Ingredient[]) => void }) {
  const nav = useNav()
  const swap = (idx: number) => nav.push(<SearchScreen onPick={pickInto(setItems, idx)} />, { modal: true })
  return <div className="card flush">
    {items.map((it, i) => <SwipeRow key={i} onEdit={() => swap(i)} onDelete={() => setItems(l => l.filter((_, j) => j !== i))}>
      <div className="entry"><div className="grow"><div className="ell">{it.name}</div><div className="sub">{fmt(it.amount)} {it.unit} · {fmt(it.grams)} g · {fmt(it.n.energy)} kcal</div>{it.line && <div className="tiny ell">“{it.line}”</div>}</div></div>
    </SwipeRow>)}
    <button className="row tap" style={{ color: 'var(--link)' }} onClick={() => nav.push(<SearchScreen onPick={pickInto(setItems)} />, { modal: true })}><Icon n="plus" size={20} /> Add ingredient</button>
  </div>
}
const toIngredient = (food: Food, grams: number, amount: number, unit: string, line?: string): Ingredient =>
  ({ foodId: food.id, name: food.name, amount, unit, grams, n: scale(food.nutrients, grams / food.base), source: food.source, line })
const pickInto = (setItems: (f: (i: Ingredient[]) => Ingredient[]) => void, idx?: number): Pick => (food, grams, amount, unit) => {
  cacheFood(food)
  setItems(l => { const it = toIngredient(food, grams, amount, unit, idx != null ? l[idx].line : undefined); if (idx == null) return [...l, it]; const c = [...l]; c[idx] = it; return c })
}

export function MealEditor({ meal }: { meal?: Meal }) {
  const nav = useNav()
  const [name, setName] = useState(meal?.name ?? '')
  const [items, setItems] = useState<Ingredient[]>(meal?.items ?? [])
  const tot = sum(items.map(i => i.n))
  const save = async () => {
    if (!name.trim() || !items.length) { alert('Give the meal a name and at least one food'); return }
    if (meal?.id) await db.meals.update(meal.id, { name, items }); else await db.meals.add({ name, items })
    nav.pop(); nav.toast('Meal saved')
  }
  return <Page title={meal ? 'Edit Meal' : 'Create Meal'} right={<button className="link" style={{ padding: '0 8px' }} onClick={save}>Save</button>}>
    <div className="card flush"><div className="input-row"><label>Name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Usual breakfast" /></div></div>
    <IngredientRows items={items} setItems={setItems} />
    <div className="card between"><span>Total</span><b>{fmt(tot.energy)} kcal · P {fmt(tot.protein)} · C {fmt(tot.netCarbs)} · F {fmt(tot.fat)}</b></div>
  </Page>
}

export function RecipeEditor({ recipe, paste }: { recipe?: Food; paste?: boolean }) {
  const nav = useNav()
  const [name, setName] = useState(recipe?.name ?? '')
  const [servings, setServings] = useState<number | undefined>(recipe?.recipe?.servings ?? 1)
  const [items, setItems] = useState<Ingredient[]>(recipe?.recipe?.items ?? [])
  const [text, setText] = useState('')
  const [parsing, setParsing] = useState(false)
  const [showPaste, setShowPaste] = useState(!!paste)
  const tot = derive(sum(items.map(i => i.n)))
  const totalG = items.reduce((a, i) => a + i.grams, 0)

  const parse = async () => {
    setParsing(true)
    await loadUSDA()
    const custom = await db.foods.toArray()
    const out: Ingredient[] = []
    for (const raw of text.split('\n').map(l => l.trim()).filter(Boolean)) {
      const p = parseLine(raw)
      if (!p.food) continue
      const words = p.food.toLowerCase()
      const mine = custom.filter(f => f.source !== 'USDA' && words.split(/\s+/).every(w => f.name.toLowerCase().includes(w)))[0]
      const food = mine ?? (await matchIngredient(p.food, p.unit))
      if (!food) { out.push({ foodId: '', name: `No match: ${p.food}`, amount: p.qty, unit: p.unit || 'serving', grams: 0, n: {}, line: raw }); continue }
      const opts = unitOptions(food)
      const u = p.unit?.toLowerCase()
      const opt = u ? opts.find(o => o.label === u) ?? opts.find(o => o.label.toLowerCase().startsWith(`1 ${u}`)) ?? opts.find(o => o.label.toLowerCase().includes(u)) : undefined
      const unit = opt ?? opts[0]
      await cacheFood(food)
      out.push(toIngredient(food, p.qty * unit.g, p.qty, unit.label, raw))
    }
    setItems(l => [...l, ...out]); setText(''); setShowPaste(false); setParsing(false)
  }
  const save = async () => {
    const sv = servings || 1
    if (!name.trim() || !items.length) { alert('Give the recipe a name and at least one ingredient'); return }
    const per = scale(tot, 1 / sv)
    const g = totalG / sv || 1
    const f: Food = { id: recipe?.id ?? `recipe:${crypto.randomUUID()}`, name: name.trim(), source: 'Recipe', base: g, nutrients: per, servings: [{ label: '1 serving', g }], recipe: { items: items.filter(i => i.foodId), servings: sv } }
    await cacheFood(f); nav.pop(); nav.toast('Recipe saved')
  }
  return <Page title={recipe ? 'Edit Recipe' : 'Create Recipe'} right={<button className="link" style={{ padding: '0 8px' }} onClick={save}>Save</button>}>
    <div className="card flush">
      <div className="input-row"><label>Name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="Recipe name" /></div>
      <div className="input-row"><label>Servings</label><NumIn className="narrow" value={servings} onChange={setServings} /></div>
    </div>
    {showPaste ? <div className="card">
      <b>Paste ingredients</b><div className="sub" style={{ marginBottom: 8 }}>One per line, e.g. “2 cups cooked rice”, “1 lb ground beef”, “3 large eggs”.</div>
      <textarea value={text} onChange={e => setText(e.target.value)} placeholder={'1 1/2 cups rolled oats\n2 tbsp peanut butter\n1 medium banana'} />
      <div className="flex" style={{ marginTop: 10 }}><button className="btn fill" disabled={!text.trim() || parsing} onClick={parse}>{parsing ? 'Matching…' : 'Match Ingredients'}</button><button className="btn ghost" onClick={() => setShowPaste(false)}>Cancel</button></div>
    </div> : <div className="pad"><button className="link" onClick={() => setShowPaste(true)}>Paste an ingredient list</button></div>}
    {items.some(i => !i.foodId) && <div className="pad warn sub">Lines marked “No match” are skipped when saving — tap Edit to choose a food.</div>}
    <div className="pad tiny">Swipe an ingredient left to change its matched food or delete it.</div>
    <IngredientRows items={items} setItems={setItems} />
    <div className="card">
      <div className="between"><span>Whole recipe</span><b>{fmt(tot.energy)} kcal · {fmt(totalG)} g</b></div>
      <div className="between"><span>Per serving</span><b>{fmt((tot.energy ?? 0) / (servings || 1))} kcal · P {fmt((tot.protein ?? 0) / (servings || 1))} · C {fmt((tot.netCarbs ?? 0) / (servings || 1))} · F {fmt((tot.fat ?? 0) / (servings || 1))}</b></div>
    </div>
  </Page>
}

// ---------- repeat items ----------
function RepeatList() {
  const nav = useNav()
  const reps = useLiveQuery(() => db.repeats.toArray(), []) ?? []
  return <Page title="Repeat Items" right={<button className="ib" aria-label="New" onClick={() => nav.push(<RepeatEditor />)}><Icon n="plus" /></button>}>
    <div className="card flush">{reps.map(r => <SwipeRow key={r.id} onEdit={() => nav.push(<RepeatEditor rep={r} />)} onDelete={() => db.repeats.delete(r.id!)}>
      <div className="entry"><Icon n="repeat" size={20} /><div className="grow"><div>{r.name}</div><div className="sub">{r.kind === 'food' ? `${fmt(r.amount)} ${r.unit} · ` : ''}{r.group} · {r.days.map(d => 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[d]).join(', ')}</div></div></div></SwipeRow>)}</div>
    {!reps.length && <div className="empty">Nothing scheduled. Repeat items add themselves to your diary on the days you pick.</div>}
  </Page>
}
function RepeatEditor({ rep }: { rep?: Repeat }) {
  const nav = useNav()
  const meals = useLiveQuery(() => db.meals.toArray(), []) ?? []
  const [r, setR] = useState<Repeat>(rep ?? { kind: 'food', refId: '', name: '', amount: 1, unit: '', grams: 0, group: 'Breakfast', days: [1, 2, 3, 4, 5], from: today() })
  const pickFood: Pick = (food, grams, amount, unit) => { cacheFood(food); setR(x => ({ ...x, kind: 'food', refId: food.id, name: food.name, grams, amount, unit })) }
  const save = async () => {
    if (!r.refId || !r.days.length) { alert('Pick a food or meal and at least one day'); return }
    if (rep?.id) await db.repeats.put(r); else await db.repeats.add(r)
    nav.pop(); nav.toast('Repeat item saved')
  }
  return <Page title="Repeat Item" right={<button className="link" style={{ padding: '0 8px' }} onClick={save}>Save</button>}>
    <div className="card flush">
      <Row label="Food" value={r.kind === 'food' && r.name ? r.name : 'Choose…'} onClick={() => nav.push(<SearchScreen onPick={pickFood} />, { modal: true })} />
      <div className="input-row"><label>…or a meal</label><select value={r.kind === 'meal' ? r.refId : ''} onChange={e => { const m = meals.find(x => String(x.id) === e.target.value); if (m) setR(x => ({ ...x, kind: 'meal', refId: String(m.id), name: m.name })) }}><option value="">—</option>{meals.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
      <div className="input-row"><label>Group</label><select value={r.group} onChange={e => setR(x => ({ ...x, group: e.target.value as MealGroup }))}>{MEAL_GROUPS.map(g => <option key={g}>{g}</option>)}</select></div>
    </div>
    <div className="chips" style={{ flexWrap: 'wrap' }}>{'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map((d, i) => <button key={d} className={'chip' + (r.days.includes(i) ? ' on' : '')} onClick={() => setR(x => ({ ...x, days: x.days.includes(i) ? x.days.filter(y => y !== i) : [...x.days, i].sort() }))}>{d}</button>)}</div>
    <div className="pad tiny">Starting today, these are added automatically when you open each matching day in the Diary.</div>
  </Page>
}

// ---------- suggest food ----------
export function SuggestScreen() {
  const nav = useNav()
  const s = useSettings()
  const [list, setList] = useState<{ food: Food; g: number; score: number; fills: string[] }[] | null>(null)
  useEffect(() => {
    (async () => {
      await loadUSDA()
      const t = targetsOf(s)
      const tot = await totalsFor(nav.date)
      const kcalLeft = t.energy - (tot.energy ?? 0)
      const gaps: [string, number, number][] = []
      for (const k in t.ranges) {
        const min = t.ranges[k].min
        if (!min || k === 'energy' || s.scoreExclude.includes(k)) continue
        const gap = min - (tot[k] ?? 0)
        if (gap > 0) gaps.push([k, gap, min])
      }
      const mine = await db.foods.toArray()
      const pool = [...mine.filter(f => f.fav || f.used), ...allUSDA()]
      const seen = new Set<string>()
      const scored = []
      for (const f of pool) {
        if (seen.has(f.id)) continue
        seen.add(f.id)
        const g = f.servings[0].g
        const n = scale(f.nutrients, g / f.base)
        if ((n.energy ?? 0) <= 0 || (n.energy ?? 0) > kcalLeft) continue
        let score = 0
        const fills: [string, number][] = []
        for (const [k, gap, min] of gaps) { const v = n[k] ?? 0; if (v > 0) { const c = Math.min(v, gap) / min; score += c; fills.push([k, c]) } }
        const personal = f.fav ? 1.25 : f.used ? 1.1 : 1
        scored.push({ food: f, g, score: score * personal, fills: fills.sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => NBY[x[0]]?.name.replace(/ \(.*/, '') ?? x[0]) })
      }
      setList(scored.sort((a, b) => b.score - a.score).slice(0, 40))
    })()
  }, [nav.date])
  return <Page title="Suggest Food">
    <div className="pad sub">Foods that fill the most of today’s remaining nutrient gaps in one serving, without going over your remaining calories. Favorites and foods you’ve logged get a small boost.</div>
    {!list && <div className="empty">Calculating…</div>}
    <div className="card flush">{list?.map(x => <button key={x.food.id} className="result" onClick={() => nav.push(<FoodDetail food={x.food} />, { modal: true })}>
      <div style={{ flex: 1, minWidth: 0 }}><div className="name">{x.food.name}</div><div className="sub">{x.food.servings[0].label} · {fmt(scale(x.food.nutrients, x.g / x.food.base).energy)} kcal</div><div className="tiny">Fills: {x.fills.join(', ')}</div></div>
      <b style={{ color: 'var(--link)' }}>{Math.round(x.score * 100)}</b>
    </button>)}</div>
    {list && !list.length && <div className="empty">No gaps left today — or no calories left for a full serving.</div>}
  </Page>
}

// ---------- nutrient search ----------
function NutrientSearch() {
  const nav = useNav()
  const [nid, setNid] = useState('protein')
  const [mode, setMode] = useState<'serving' | 'kcal' | 'g100'>('kcal')
  const [ready, setReady] = useState(false)
  const local = useLiveQuery(() => db.foods.toArray(), []) ?? []
  useEffect(() => { loadUSDA().then(() => setReady(true)) }, [])
  const rows = useMemo(() => {
    if (!ready) return []
    const d = NBY[nid]
    return [...local, ...allUSDA()].map(f => {
      const per100 = (f.nutrients[nid] ?? 0) * (100 / f.base)
      const serv = scale(f.nutrients, f.servings[0].g / f.base)
      const kcal = f.nutrients.energy ?? 0
      const v = mode === 'serving' ? serv[nid] ?? 0 : mode === 'g100' ? per100 : kcal > 5 ? ((f.nutrients[nid] ?? 0) / kcal) * 100 : 0
      return { f, v, serv }
    }).filter(r => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 100).map(r => ({ ...r, unit: d.unit }))
  }, [nid, mode, ready, local])
  return <Page title="Nutrient Search">
    <div className="card flush">
      <div className="input-row"><label>Nutrient</label><select value={nid} onChange={e => setNid(e.target.value)}>{NUTRIENTS.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select></div>
      <div className="pad"><Seg value={mode} options={[['kcal', 'Per 100 kcal'], ['serving', 'Per serving'], ['g100', 'Per 100 g']]} onChange={setMode} /></div>
    </div>
    {!ready && <div className="empty">Loading foods…</div>}
    <div className="card flush">{rows.map(r => <button key={r.f.id} className="result" onClick={() => nav.push(<FoodDetail food={r.f} />, { modal: true })}>
      <div style={{ flex: 1, minWidth: 0 }}><div className="name">{r.f.name}</div><div className="sub">{r.f.servings[0].label} · {fmt(r.serv.energy)} kcal</div></div>
      <b>{fmt(r.v, r.unit)}</b>
    </button>)}</div>
  </Page>
}

