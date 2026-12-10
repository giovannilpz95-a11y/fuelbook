import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, cacheFood, logFood, saveSettings, targetsOf, totalsFor, useSettings, MEAL_GROUPS, type Ingredient, type Meal, type MealGroup, type Settings } from './db'
import { CHAINS, METRIC_LABEL, calcItem, comboOK, defaultItem, loadChain, loadReady, metricOf, metrics, orderFood, priceKey, sumCalcs, toNut, type Calc, type MetricKey, type Order, type OrderItem } from './ff'
import type { FFChain, FFItem, FFN } from './fftypes'
import { fmt, type Nut } from './nutrients'
import { Icon, NumIn, Page, Seg, SwipeRow, Toggle, useNav } from './ui'
import { MacroPage } from './Diary'
import { askStopFast } from './Search'

const NOTE = 'Prices are estimates and vary by location; nutrition is from each chain’s published info.'
const $ = (v: number) => (isFinite(v) ? `$${v.toFixed(2)}` : '—')

// ---------- cart (current order), kept on the device ----------
function useCart(): [Order, (o: Order) => void] {
  const v = useLiveQuery(() => db.kv.get('ffCart'), [])
  return [(v?.value as Order) ?? { items: [] }, o => { db.kv.put({ key: 'ffCart', value: o }) }]
}
function useChains() {
  const [chains, setChains] = useState<Record<string, FFChain>>({})
  useEffect(() => { loadReady().then(l => setChains(Object.fromEntries(l.map(c => [c.id, c])))) }, [])
  return chains
}
const calcAll = (o: Order, chains: Record<string, FFChain>, p: Settings['ffPrices']) => o.items.map(i => (chains[i.chain] ? calcItem(chains[i.chain], i, p) : null))

// ---------- home ----------
export function FastFoodHome() {
  const nav = useNav()
  const [cart] = useCart()
  const saved = useLiveQuery(() => db.meals.filter(m => !!m.ff).toArray(), []) ?? []
  return <Page title="Fast Food Meal Maker">
    <div className="banner"><span style={{ flex: 1 }}>{NOTE}</span></div>
    <h3 style={{ padding: '0 14px' }}>Chains</h3>
    <div className="card flush">{CHAINS.map(c => <button key={c.id} className="row tap" disabled={!c.ready} style={{ opacity: c.ready ? 1 : 0.45 }} onClick={() => nav.push(<ChainMenu chainId={c.id} />)}>
      <div className="grow"><b>{c.name}</b>{!c.ready && <div className="sub">Coming soon</div>}</div>{c.ready && <Icon n="chevR" size={18} />}</button>)}</div>
    <div className="card flush">
      <button className="row tap" onClick={() => nav.push(<Rankings />)}><Icon n="sort" size={22} /><div className="grow">Rankings</div><Icon n="chevR" size={18} /></button>
      <button className="row tap" onClick={() => nav.push(<BestMealFinder />)}><Icon n="bulb" size={22} /><div className="grow">Best Meal Finder</div><Icon n="chevR" size={18} /></button>
      <button className="row tap" onClick={() => nav.push(<OrderScreen />)}><Icon n="burger" size={22} /><div className="grow">My Order</div><span className="sub">{cart.items.length} items</span><Icon n="chevR" size={18} /></button>
    </div>
    {saved.length > 0 && <><h3 style={{ padding: '0 14px' }}>Saved orders</h3>
      <div className="card flush">{saved.map(m => <SwipeRow key={m.id} onDelete={() => confirm(`Delete ${m.name}?`) && db.meals.delete(m.id!)} onTap={() => nav.push(<OrderScreen saved={m} />)}>
        <div className="entry"><div className="grow"><div>{m.name}</div><div className="sub">{m.ff!.chain} · {$(m.ff!.price)} · {fmt(m.items.reduce((a, i) => a + (i.n.energy ?? 0), 0))} kcal</div></div><Icon n="chevR" size={18} /></div></SwipeRow>)}</div></>}
  </Page>
}

function CartBar() {
  const nav = useNav()
  const s = useSettings()
  const [cart] = useCart()
  const chains = useChains()
  if (!cart.items.length) return null
  const t = sumCalcs(calcAll(cart, chains, s.ffPrices))
  return <div className="totals"><button className="between" style={{ width: '100%', minHeight: 44 }} onClick={() => nav.push(<OrderScreen />)}>
    <span><b>My Order · {cart.items.length}</b> <span className="sub">{fmt(t.n.cal)} cal · {fmt(t.n.pro)} g protein</span></span><b>{$(t.price)} ›</b></button></div>
}

// ---------- menu ----------
function ChainMenu({ chainId }: { chainId: string }) {
  const nav = useNav()
  const s = useSettings()
  const [chain, setChain] = useState<FFChain | null>(null)
  const [cat, setCat] = useState<string>('')
  const [q, setQ] = useState('')
  useEffect(() => { loadChain(chainId).then(c => { setChain(c); setCat(c?.categories[0]?.id ?? '') }) }, [chainId])
  if (!chain) return <Page title="Loading…"><div className="empty">Loading menu…</div></Page>
  const items = chain.items.filter(i => (q ? i.name.toLowerCase().includes(q.toLowerCase()) : i.category === cat))
  return <><Page title={chain.name} right={<button className="ib" aria-label="Edit prices" onClick={() => nav.push(<BulkPrices chain={chain} />)}><Icon n="edit" /></button>}>
    <div className="pad" style={{ paddingBottom: 0 }}><input placeholder={`Search ${chain.name}`} value={q} onChange={e => setQ(e.target.value)} /></div>
    {!q && <div className="chips">{chain.categories.map(c => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.name}</button>)}</div>}
    <div className="card flush">{items.map(it => {
      const c = calcItem(chain, defaultItem(chain, it), s.ffPrices)!
      return <button key={it.id} className="result" onClick={() => nav.push(<ItemBuilder chain={chain} oi={defaultItem(chain, it)} />)}>
        <div style={{ flex: 1, minWidth: 0 }}><div className="name">{it.name}</div><div className="sub">{fmt(c.n.cal)} cal · {fmt(c.n.pro)} g protein{it.combo ? ' · meal available' : ''}</div></div>
        <div style={{ textAlign: 'right' }}><b>{$(c.price)}</b>{c.edited ? <div><span className="tag edited">edited</span></div> : <div className="tiny">est.</div>}</div>
      </button>
    })}</div>
    <div className="pad tiny">Prices: {chain.priceArea} · updated {chain.updated}. {NOTE}</div>
  </Page><CartBar /></>
}

// ---------- item builder ----------
export function ItemBuilder({ chain, oi: init, onSave }: { chain: FFChain; oi: OrderItem; onSave?: (o: OrderItem) => void }) {
  const nav = useNav()
  const s = useSettings()
  const [cart, setCart] = useCart()
  const [oi, setOi] = useState<OrderItem>(init)
  const it = chain.items.find(i => i.id === oi.item)!
  const c = calcItem(chain, oi, s.ffPrices)!
  const setQty = (g: string, o: string, q: number) => setOi(x => ({ ...x, sel: { ...x.sel, [g]: { ...x.sel[g], [o]: Math.max(0, q) } } }))
  const choice = (list: { item: string; size: string; upcharge: number }[], val: string, set: (v: string) => void) =>
    <select value={val} onChange={e => set(e.target.value)}>{list.map(ch => { const ci = chain.items.find(i => i.id === ch.item), cs = ci?.sizes.find(z => z.id === ch.size); return <option key={`${ch.item}:${ch.size}`} value={`${ch.item}:${ch.size}`}>{cs && cs.name !== 'Regular' ? cs.name + ' ' : ''}{ci?.name ?? ch.item}{ch.upcharge ? ` (+${$(ch.upcharge)})` : ''} · {cs?.n.cal ?? '?'} cal</option> })}</select>
  const save = () => {
    if (onSave) { onSave(oi); nav.pop(); return }
    setCart({ ...cart, items: [...cart.items, oi] }); nav.pop(); nav.toast(`Added ${it.name}`)
  }
  return <>
    <Page title={it.name}>
      {it.note && <div className="pad sub">{it.note}</div>}
      {it.sizes.length > 1 && <div className="card"><b>Size</b><div className="chips" style={{ padding: '8px 0 0', flexWrap: 'wrap' }}>{it.sizes.map(z => <button key={z.id} className={'chip' + (oi.size === z.id ? ' on' : '')} onClick={() => setOi(x => ({ ...x, size: z.id, combo: comboOK(it, z.id) ? x.combo : undefined }))}>{z.name} · {z.n.cal} cal</button>)}</div></div>}
      {it.combo && comboOK(it, oi.size) && <div className="card">
        <div className="between"><b>Make it a {it.combo.name ?? 'Meal'}</b><Toggle label="Make it a meal" on={!!oi.combo} onChange={v => setOi(x => ({ ...x, combo: v ? { side: it.combo!.side.default, drink: it.combo!.drink.default } : undefined }))} /></div>
        {oi.combo && <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
          <label className="sub">Side{choice(it.combo.side.choices, oi.combo.side, v => setOi(x => ({ ...x, combo: { ...x.combo!, side: v } })))}</label>
          <label className="sub">Drink{choice(it.combo.drink.choices, oi.combo.drink, v => setOi(x => ({ ...x, combo: { ...x.combo!, drink: v } })))}</label>
        </div>}
      </div>}
      {(it.groups ?? []).map(g => {
        const single = g.max === 1
        return <div className="card flush" key={g.id}>
          <div className="pad between" style={{ paddingBottom: 6 }}><b>{g.name}</b><span className="tiny">{g.required ? 'Required' : 'Optional'}{g.max > 1 ? ` · up to ${g.max}` : ''}</span></div>
          {g.options.map(o => {
            const q = oi.sel[g.id]?.[o.id] ?? 0
            const info = <div style={{ flex: 1 }}><div>{o.name}{o.nSrc === 'est' && <span className="tag est" style={{ marginLeft: 6 }}>est.</span>}</div>
              <div className="tiny">{[o.n?.cal ? `${o.n.cal > 0 ? '+' : ''}${fmt(o.n.cal)} cal` : '', o.n?.pro ? `${o.n.pro > 0 ? '+' : ''}${fmt(o.n.pro)} g protein` : '', o.price ? `+${$(s.ffPrices[priceKey(chain.id, it.id, o.id)] ?? o.price)}` : ''].filter(Boolean).join(' · ')}</div></div>
            if ((o.maxQty ?? 1) > 1) return <div key={o.id} className="opt">{info}<div className="stepper"><button aria-label="Less" onClick={() => setQty(g.id, o.id, q - 1)}>−</button><b>{q}</b><button aria-label="More" onClick={() => setQty(g.id, o.id, Math.min(o.maxQty!, q + 1))}>+</button></div></div>
            return <button key={o.id} className={'opt' + (q ? ' on' : '')} onClick={() => {
              if (single) setOi(x => ({ ...x, sel: { ...x.sel, [g.id]: { [o.id]: g.required ? 1 : q ? 0 : 1 } } }))
              else setQty(g.id, o.id, q ? 0 : 1)
            }}><span className={single ? 'radio' : 'box'}>{!single && q ? <Icon n="check" size={16} /> : null}</span>{info}</button>
          })}
        </div>
      })}
      <div className="card flex"><span style={{ flex: 1 }}>Quantity</span><div className="stepper"><button aria-label="Less" onClick={() => setOi(x => ({ ...x, qty: Math.max(1, x.qty - 1) }))}>−</button><b>{oi.qty}</b><button aria-label="More" onClick={() => setOi(x => ({ ...x, qty: x.qty + 1 }))}>+</button></div></div>
      <div className="pad tiny">{c.est ? 'Some values are estimated from USDA data where the chain does not publish them. ' : ''}{NOTE}</div>
    </Page>
    <TotalsBar price={c.price} n={c.n} edited={c.edited} action={<button className="btn accent block" onClick={save}>{onSave ? 'Update Item' : 'Add to Order'} · {$(c.price)}</button>} />
  </>
}

function TotalsBar({ price, n, edited, action }: { price: number; n: FFN; edited?: boolean; action?: React.ReactNode }) {
  const m = metrics(price, n)
  return <div className="totals">
    <div className="metrics">
      <div><b>{$(price)}</b><span>price{edited ? ' · edited' : ' · est.'}</span></div><div><b>{fmt(n.cal)}</b><span>cal</span></div>
      <div><b>{fmt(n.pro)} g</b><span>protein</span></div><div><b>{fmt(n.carb)} / {fmt(n.fat)}</b><span>carbs / fat g</span></div>
      <div><b>{fmt(m.proPerDollar)}</b><span>protein g/$</span></div><div><b>{$(m.dollarPerPro)}</b><span>$ / g protein</span></div>
      <div><b>{fmt(m.calPerDollar)}</b><span>cal / $</span></div><div><b>{fmt(m.proPer100Cal)}</b><span>protein / 100 cal</span></div>
    </div>
    {action && <div style={{ marginTop: 10 }}>{action}</div>}
  </div>
}

// ---------- order ----------
export function OrderScreen({ saved }: { saved?: Meal }) {
  const nav = useNav()
  const s = useSettings()
  const [cart, setCart] = useCart()
  const chains = useChains()
  const order: Order = saved ? (saved.ff!.order as Order) : cart
  const setOrder = saved ? async (o: Order) => { const cs = calcAll(o, chains, s.ffPrices); await db.meals.update(saved.id!, { ff: { ...saved.ff!, order: o, price: sumCalcs(cs).price }, items: ingredients(o, cs, chains) }) } : setCart
  const cs = calcAll(order, chains, s.ffPrices)
  const tot = sumCalcs(cs)
  const tax = tot.price * (s.taxPct / 100)
  const m = metrics(tot.price, tot.n)
  const [today, setToday] = useState<Nut>({})
  useEffect(() => { totalsFor(nav.date).then(setToday) }, [nav.date])
  const t = targetsOf(s)
  const chainNames = [...new Set(order.items.map(i => chains[i.chain]?.name).filter(Boolean))].join(' + ')

  const saveOrder = async () => {
    const name = prompt('Name this order', saved?.name ?? `${chainNames} order`)
    if (!name) return
    const items = ingredients(order, cs, chains)
    for (const [i, oi] of order.items.entries()) await cacheFood(orderFood(chains[oi.chain].name, items[i].name, cs[i]!.n, items[i].foodId))
    await db.meals.add({ name, items, fav: 1, ff: { chain: chainNames, order: { ...order, name }, price: tot.price } })
    nav.toast('Order saved to Favorites and Custom Meals')
  }
  const dup = () => { setCart({ items: order.items.map(i => ({ ...i })) }); nav.pop(); nav.push(<OrderScreen />); nav.toast('Copied into My Order — tweak away') }
  const compare = async () => {
    const list = await db.meals.filter(x => !!x.ff && x.id !== saved?.id).toArray()
    if (!list.length) { nav.toast('Save another order first'); return }
    nav.sheet(list.map(x => ({ label: x.name, onClick: () => nav.push(<Compare a={{ name: saved?.name ?? 'This order', order }} b={{ name: x.name, order: x.ff!.order as Order }} />) })), 'Compare with')
  }
  return <>
    <Page title={saved?.name ?? 'My Order'} right={!saved && order.items.length ? <button className="link" style={{ padding: '0 8px' }} onClick={() => confirm('Clear the order?') && setCart({ items: [] })}>Clear</button> : undefined}>
      {!order.items.length && <div className="empty">Your order is empty. Pick a chain and add items.</div>}
      <div className="card flush">{order.items.map((oi, i) => {
        const c = cs[i]
        if (!c) return null
        return <SwipeRow key={i} onEdit={() => nav.push(<ItemBuilder chain={chains[oi.chain]} oi={oi} onSave={u => setOrder({ ...order, items: order.items.map((x, j) => (j === i ? u : x)) })} />)}
          onDelete={() => setOrder({ ...order, items: order.items.filter((_, j) => j !== i) })}
          onTap={() => nav.push(<ItemBuilder chain={chains[oi.chain]} oi={oi} onSave={u => setOrder({ ...order, items: order.items.map((x, j) => (j === i ? u : x)) })} />)}>
          <div className="entry"><div className="grow"><div>{oi.qty > 1 ? `${oi.qty}× ` : ''}{c.item.name}{c.edited && <span className="tag edited" style={{ marginLeft: 6 }}>edited</span>}</div><div className="sub ell">{chains[oi.chain].name}{c.label ? ` · ${c.label}` : ''}</div>
            <div className="tiny">{fmt(c.n.cal)} cal · P {fmt(c.n.pro)} · C {fmt(c.n.carb)} · F {fmt(c.n.fat)} · {tot.n.cal ? Math.round((c.n.cal / tot.n.cal) * 100) : 0}% of order</div></div><b>{$(c.price)}</b></div>
        </SwipeRow>
      })}</div>
      {order.items.length > 0 && <>
        <div className="card">
          <div className="between"><span>Subtotal</span><b>{$(tot.price)}</b></div>
          <div className="between"><span className="sub">Sales tax {s.taxPct}%</span><span className="sub">{$(tax)}</span></div>
          <div className="between"><span>Total</span><b style={{ fontSize: 18 }}>{$(tot.price + tax)}</b></div>
          <div className="tiny">Estimated prices — edit them in each chain’s menu (pencil icon).</div>
        </div>
        <div className="card"><h2>Value</h2><table className="cmp"><tbody>
          <tr><td>Protein per $</td><td>{fmt(m.proPerDollar)} g</td></tr><tr><td>$ per g protein</td><td>{$(m.dollarPerPro)}</td></tr>
          <tr><td>Calories per $</td><td>{fmt(m.calPerDollar)}</td></tr><tr><td>$ per 100 cal</td><td>{$(m.dollarPer100Cal)}</td></tr><tr><td>Protein per 100 cal</td><td>{fmt(m.proPer100Cal)} g</td></tr>
          <tr><td>Sodium</td><td>{fmt(tot.n.sod)} mg</td></tr><tr><td>Fiber · Sugars</td><td>{fmt(tot.n.fib)} g · {fmt(tot.n.sug)} g</td></tr>
        </tbody></table></div>
        <div className="card"><h2>How it fits today</h2><MacroPage s={{ ...s, showRemaining: true }} totals={today} preview={toNut(tot.n)} />
          <div className="tiny">Remaining after this order: {fmt(t.energy - (today.energy ?? 0) - tot.n.cal)} kcal · {fmt(t.protein - (today.protein ?? 0) - tot.n.pro)} g protein</div></div>
        <div className="pad" style={{ display: 'grid', gap: 10 }}>
          <button className="btn accent block" onClick={() => nav.push(<AddOrderToDiary order={order} />)}>Add to Diary</button>
          <div className="grid2"><button className="btn" onClick={saveOrder}>Save Order</button><button className="btn" onClick={dup}>Duplicate & Tweak</button></div>
          <button className="btn ghost" onClick={compare}>Compare with a saved order</button>
        </div>
      </>}
    </Page>
    {order.items.length > 0 && <TotalsBar price={tot.price} n={tot.n} edited={cs.some(c => c?.edited)} />}
  </>
}

function ingredients(o: Order, cs: (Calc | null)[], chains: Record<string, FFChain>): Ingredient[] {
  return o.items.map((oi, i) => {
    const c = cs[i]!
    const name = `${chains[oi.chain].name}, ${oi.qty > 1 ? oi.qty + '× ' : ''}${c.item.name}${c.label ? ` (${c.label})` : ''}`
    const id = `ff:${oi.chain}:${oi.item}:${hash(JSON.stringify(oi))}`
    return { foodId: id, name, amount: 1, unit: '1 order', grams: 1, n: toNut(c.n), source: 'Fast Food' }
  })
}
const hash = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 0).toString(36) }

function AddOrderToDiary({ order }: { order: Order }) {
  const nav = useNav()
  const s = useSettings()
  const chains = useChains()
  const [group, setGroup] = useState<MealGroup>('Lunch')
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5))
  const [single, setSingle] = useState(true)
  const go = async () => {
    const cs = calcAll(order, chains, s.ffPrices)
    const [hh, mm] = time.split(':').map(Number)
    const when = new Date(nav.date + 'T00:00'); when.setHours(hh, mm)
    await askStopFast(s.fasting.askStop)
    const names = [...new Set(order.items.map(i => chains[i.chain].name))]
    if (single) {
      const tot = sumCalcs(cs)
      const f = orderFood(names.join(' + '), order.name ?? `${names.join(' + ')} order`, tot.n, `ff:order:${hash(JSON.stringify(order))}`)
      await logFood(f, 1, 1, '1 order', nav.date, group, when.getTime())
    } else {
      const ing = ingredients(order, cs, chains)
      for (const [i, it] of ing.entries()) await logFood(orderFood(chains[order.items[i].chain].name, it.name, cs[i]!.n, it.foodId), 1, 1, '1 order', nav.date, group, when.getTime())
    }
    nav.popAll(); nav.setTab('diary'); nav.toast('Order added to Diary')
  }
  return <Page title="Add to Diary">
    <div className="card flush">
      <div className="input-row"><label>Group</label><select value={group} onChange={e => setGroup(e.target.value as MealGroup)}>{MEAL_GROUPS.map(g => <option key={g}>{g}</option>)}</select></div>
      <div className="input-row"><label>Time</label><input type="time" value={time} onChange={e => setTime(e.target.value)} style={{ width: 130 }} /></div>
    </div>
    <div className="card"><Seg value={single ? 'one' : 'sep'} options={[['one', 'One entry'], ['sep', 'Separate items']]} onChange={v => setSingle(v === 'one')} /></div>
    <div className="pad"><button className="btn accent block" onClick={go}>Add to Diary</button></div>
  </Page>
}

function Compare({ a, b }: { a: { name: string; order: Order }; b: { name: string; order: Order } }) {
  const s = useSettings()
  const chains = useChains()
  const A = sumCalcs(calcAll(a.order, chains, s.ffPrices)), B = sumCalcs(calcAll(b.order, chains, s.ffPrices))
  const rows: [string, (x: typeof A) => string][] = [
    ['Price', x => $(x.price)], ['Calories', x => fmt(x.n.cal)], ['Protein', x => `${fmt(x.n.pro)} g`], ['Carbs', x => `${fmt(x.n.carb)} g`], ['Fat', x => `${fmt(x.n.fat)} g`], ['Sodium', x => `${fmt(x.n.sod)} mg`],
    ['Protein per $', x => fmt(metrics(x.price, x.n).proPerDollar)], ['$ per g protein', x => $(metrics(x.price, x.n).dollarPerPro)], ['Calories per $', x => fmt(metrics(x.price, x.n).calPerDollar)], ['Protein per 100 cal', x => fmt(metrics(x.price, x.n).proPer100Cal)],
  ]
  return <Page title="Compare Orders"><div className="card"><table className="cmp">
    <thead><tr><th /><th>{a.name}</th><th>{b.name}</th></tr></thead>
    <tbody>{rows.map(([l, f]) => <tr key={l}><td>{l}</td><td>{f(A)}</td><td>{f(B)}</td></tr>)}</tbody>
  </table></div></Page>
}

// ---------- bulk price edit ----------
function BulkPrices({ chain }: { chain: FFChain }) {
  const s = useSettings()
  const [q, setQ] = useState('')
  const set = (k: string, v: number | undefined) => { const p = { ...s.ffPrices }; if (v == null) delete p[k]; else p[k] = v; saveSettings({ ffPrices: p }) }
  const field = (k: string, est: number, label: string) => <div className="input-row" key={k}><label>{label}<div className="tiny">est. {$(est)}{s.ffPrices[k] != null && <span className="tag edited" style={{ marginLeft: 6 }}>edited</span>}</div></label><NumIn className="narrow" value={s.ffPrices[k]} onChange={v => set(k, v)} placeholder={est.toFixed(2)} /></div>
  return <Page title={`${chain.name} prices`} right={<button className="link" style={{ padding: '0 8px' }} onClick={() => { if (confirm('Clear all your prices for this chain?')) saveSettings({ ffPrices: Object.fromEntries(Object.entries(s.ffPrices).filter(([k]) => !k.startsWith(chain.id + '/'))) }) }}>Reset</button>}>
    <div className="pad sub">Type your store’s prices. Blank = use the estimate ({chain.priceArea}, {chain.updated}).</div>
    <div className="pad" style={{ paddingTop: 0 }}><input placeholder="Filter items" value={q} onChange={e => setQ(e.target.value)} /></div>
    {chain.categories.map(cat => {
      const items = chain.items.filter(i => i.category === cat.id && i.name.toLowerCase().includes(q.toLowerCase()))
      if (!items.length) return null
      return <div key={cat.id}><h3 style={{ padding: '0 14px' }}>{cat.name}</h3><div className="card flush">{items.map(it => <div key={it.id}>
        {it.sizes.map(z => field(priceKey(chain.id, it.id, z.id), z.price, `${it.name}${it.sizes.length > 1 ? ` · ${z.name}` : ''}`))}
        {it.combo && it.sizes.filter(z => comboOK(it, z.id)).map(z => field(priceKey(chain.id, it.id, `combo-${z.id}`), it.combo!.sizePrices?.[z.id] ?? it.combo!.price, `${it.name}${it.sizes.length > 1 ? ` · ${z.name}` : ''} ${it.combo!.name ?? 'Meal'}`))}
      </div>)}</div></div>
    })}
  </Page>
}

// ---------- rankings ----------
interface Ranked { chain: FFChain; it: FFItem; oi: OrderItem; price: number; n: FFN; combo: boolean; label: string }
function allRows(chains: Record<string, FFChain>, prices: Settings['ffPrices']): Ranked[] {
  const out: Ranked[] = []
  for (const chain of Object.values(chains)) for (const it of chain.items) for (const z of it.sizes) for (const combo of comboOK(it, z.id) ? [false, true] : [false]) {
    const oi = defaultItem(chain, it, z.id, combo)
    const c = calcItem(chain, oi, prices)!
    out.push({ chain, it, oi, price: c.price, n: c.n, combo, label: `${it.name}${it.sizes.length > 1 ? ` · ${z.name}` : ''}${combo ? ` ${it.combo!.name ?? 'Meal'}` : ''}` })
  }
  return out
}
interface Filters { chains: string[]; cat: string; kind: 'all' | 'item' | 'combo'; minPrice?: number; maxPrice?: number; minCal?: number; maxCal?: number; minPro?: number; maxSod?: number; drinks: boolean; sides: boolean; sauces: boolean; sort: MetricKey; desc: boolean }
const BASE: Filters = { chains: [], cat: '', kind: 'all', drinks: false, sides: true, sauces: false, sort: 'proPerDollar', desc: true }
const PRESETS: { name: string; f: Partial<Filters> }[] = [
  { name: 'Best protein per $', f: { sort: 'proPerDollar', desc: true, minPro: 20 } },
  { name: 'Lean under 600 cal', f: { sort: 'proPer100Cal', desc: true, maxCal: 600, minPro: 25 } },
  { name: 'Most calories per $', f: { sort: 'calPerDollar', desc: true } },
  { name: 'Cheapest meals', f: { sort: 'price', desc: false, kind: 'combo' } },
]
function Rankings() {
  const nav = useNav()
  const s = useSettings()
  const chains = useChains()
  const [f, setF] = useState<Filters>(BASE)
  const [showF, setShowF] = useState(false)
  const mine = useLiveQuery(() => db.kv.get('ffPresets'), [])?.value as { name: string; f: Filters }[] | undefined
  const rows = useMemo(() => allRows(chains, s.ffPrices), [chains, s.ffPrices])
  const cats = [...new Set(Object.values(chains).flatMap(c => c.categories.filter(k => !f.chains.length || f.chains.includes(c.id)).map(k => k.name)))]
  const list = rows.filter(r =>
    (!f.chains.length || f.chains.includes(r.chain.id)) && (!f.cat || r.chain.categories.find(c => c.id === r.it.category)?.name === f.cat) &&
    (f.kind === 'all' || (f.kind === 'combo') === r.combo) && (f.minPrice == null || r.price >= f.minPrice) && (f.maxPrice == null || r.price <= f.maxPrice) &&
    (f.minCal == null || r.n.cal >= f.minCal) && (f.maxCal == null || r.n.cal <= f.maxCal) && (f.minPro == null || r.n.pro >= f.minPro) && (f.maxSod == null || (r.n.sod ?? 0) <= f.maxSod) &&
    (f.drinks || r.it.type !== 'drink') && (f.sides || r.it.type !== 'side') && (f.sauces || r.it.type !== 'sauce') && r.price > 0)
    .map(r => ({ r, v: metricOf(f.sort, r.price, r.n) })).filter(x => isFinite(x.v)).sort((a, b) => (f.desc ? b.v - a.v : a.v - b.v)).slice(0, 150)
  const num = (k: keyof Filters, label: string) => <label className="sub">{label}<NumIn value={f[k] as number | undefined} onChange={v => setF(x => ({ ...x, [k]: v }))} /></label>
  const savePreset = () => { const name = prompt('Preset name'); if (name) db.kv.put({ key: 'ffPresets', value: [...(mine ?? []), { name, f }] }) }
  return <Page title="Rankings" right={<button className="ib" aria-label="Filters" onClick={() => setShowF(!showF)}><Icon n="filter" /></button>}>
    <div className="chips">{[...PRESETS, ...(mine ?? [])].map(p => <button key={p.name} className="chip" onClick={() => setF({ ...BASE, ...p.f })}>{p.name}</button>)}</div>
    <div className="card" style={{ display: 'grid', gap: 10 }}>
      <div className="flex"><select value={f.sort} onChange={e => setF(x => ({ ...x, sort: e.target.value as MetricKey }))}>{Object.entries(METRIC_LABEL).map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}</select>
        <button className="btn" style={{ minWidth: 92 }} onClick={() => setF(x => ({ ...x, desc: !x.desc }))}>{f.desc ? 'High → Low' : 'Low → High'}</button></div>
      {showF && <>
        <div className="chips" style={{ padding: 0, flexWrap: 'wrap' }}>{Object.values(chains).map(c => <button key={c.id} className={'chip' + (f.chains.includes(c.id) ? ' on' : '')} onClick={() => setF(x => ({ ...x, chains: x.chains.includes(c.id) ? x.chains.filter(y => y !== c.id) : [...x.chains, c.id] }))}>{c.name}</button>)}</div>
        <select value={f.cat} onChange={e => setF(x => ({ ...x, cat: e.target.value }))}><option value="">All categories</option>{cats.map(c => <option key={c}>{c}</option>)}</select>
        <Seg value={f.kind} options={[['all', 'All'], ['item', 'Items'], ['combo', 'Meals/Combos']]} onChange={v => setF(x => ({ ...x, kind: v }))} />
        <div className="grid2">{num('minPrice', 'Min price $')}{num('maxPrice', 'Max price $')}{num('minCal', 'Min cal')}{num('maxCal', 'Max cal')}{num('minPro', 'Min protein g')}{num('maxSod', 'Max sodium mg')}</div>
        <div className="flex" style={{ flexWrap: 'wrap' }}>{(['drinks', 'sides', 'sauces'] as const).map(k => <button key={k} className={'chip' + (f[k] ? ' on' : '')} onClick={() => setF(x => ({ ...x, [k]: !x[k] }))}>{f[k] ? 'Include' : 'Exclude'} {k}</button>)}</div>
        <div className="flex"><button className="btn" onClick={savePreset}>Save preset</button><button className="btn ghost" onClick={() => setF(BASE)}>Reset</button></div>
      </>}
    </div>
    <div className="card flush">{list.map(({ r, v }, i) => <button key={i} className="result" onClick={() => nav.push(<ItemBuilder chain={r.chain} oi={r.oi} />)}>
      <div style={{ flex: 1, minWidth: 0 }}><div className="name">{r.label}</div><div className="sub">{r.chain.name} · {$(r.price)} · {fmt(r.n.cal)} cal · {fmt(r.n.pro)} g protein</div></div>
      <b style={{ color: 'var(--link)', textAlign: 'right' }}>{['price', 'dollarPerPro', 'dollarPer100Cal'].includes(f.sort) ? $(v) : fmt(v)}</b>
    </button>)}</div>
    {!list.length && <div className="empty">No items match these filters.</div>}
    <div className="pad tiny">{NOTE}</div>
  </Page>
}

// ---------- best meal finder ----------
function BestMealFinder() {
  const nav = useNav()
  const s = useSettings()
  const chains = useChains()
  const [, setCart] = useCart()
  const [budget, setBudget] = useState<number | undefined>(15)
  const [minPro, setMinPro] = useState<number | undefined>(40)
  const [maxCal, setMaxCal] = useState<number | undefined>()
  const [maxItems, setMaxItems] = useState(3)
  const [pick, setPick] = useState<string[]>([])
  const [drinks, setDrinks] = useState(false)
  const [sort, setSort] = useState<MetricKey>('pro')
  const [res, setRes] = useState<{ chain: FFChain; items: Ranked[]; price: number; n: FFN }[] | null>(null)
  useEffect(() => { totalsFor(nav.date).then(t => setMaxCal(Math.max(0, Math.round(targetsOf(s).energy - (t.energy ?? 0))))) }, [nav.date])

  const run = () => {
    const tax = 1 + s.taxPct / 100
    const out: { chain: FFChain; items: Ranked[]; price: number; n: FFN }[] = []
    for (const chain of Object.values(chains)) {
      if (pick.length && !pick.includes(chain.id)) continue
      // shortcut: search only the 45 best-value candidates per chain, which keeps 3-4 item search instant on a phone
      const pool = allRows({ [chain.id]: chain }, s.ffPrices).filter(r => r.price > 0 && r.it.type !== 'sauce' && (drinks || r.it.type !== 'drink') && r.price * tax <= (budget ?? 1e9) && r.n.cal <= (maxCal ?? 1e9))
        .sort((a, b) => b.n.pro / b.price - a.n.pro / a.price).slice(0, 45)
      const rec = (start: number, chosen: Ranked[], price: number, n: FFN) => {
        if (chosen.length && n.pro >= (minPro ?? 0)) out.push({ chain, items: [...chosen], price, n })
        if (chosen.length >= maxItems) return
        for (let i = start; i < pool.length; i++) {
          const r = pool[i], p2 = price + r.price
          const n2 = { ...n, cal: n.cal + r.n.cal, pro: n.pro + r.n.pro, fat: n.fat + r.n.fat, carb: n.carb + r.n.carb }
          if (p2 * tax > (budget ?? 1e9) || n2.cal > (maxCal ?? 1e9)) continue
          chosen.push(r); rec(i, chosen, p2, n2); chosen.pop()
        }
      }
      rec(0, [], 0, { cal: 0, pro: 0, fat: 0, carb: 0 })
    }
    setRes(out)
  }
  const desc = !['price', 'dollarPerPro', 'dollarPer100Cal'].includes(sort)
  const top = (res ?? []).map(o => ({ o, v: metricOf(sort, o.price, o.n) })).filter(x => isFinite(x.v)).sort((a, b) => (desc ? b.v - a.v : a.v - b.v) || a.o.price - b.o.price).slice(0, 10)
  const toOrder = (o: { items: Ranked[] }): Order => ({ items: o.items.map(r => ({ ...r.oi })) })
  return <Page title="Best Meal Finder">
    <div className="card flush">
      <div className="input-row"><label>Budget (after tax)</label><NumIn className="narrow" value={budget} onChange={setBudget} /><span className="sub">$</span></div>
      <div className="input-row"><label>Minimum protein</label><NumIn className="narrow" value={minPro} onChange={setMinPro} /><span className="sub">g</span></div>
      <div className="input-row"><label>Maximum calories<div className="tiny">Default: what’s left today</div></label><NumIn className="narrow" value={maxCal} onChange={setMaxCal} /><span className="sub">cal</span></div>
      <div className="input-row"><label>Max items</label><div style={{ width: 160 }}><Seg value={String(maxItems)} options={[['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]} onChange={v => setMaxItems(+v)} /></div></div>
    </div>
    <div className="chips" style={{ flexWrap: 'wrap' }}>{Object.values(chains).map(c => <button key={c.id} className={'chip' + (pick.includes(c.id) ? ' on' : '')} onClick={() => setPick(p => (p.includes(c.id) ? p.filter(x => x !== c.id) : [...p, c.id]))}>{c.name}</button>)}
      <button className={'chip' + (drinks ? ' on' : '')} onClick={() => setDrinks(!drinks)}>Include drinks</button></div>
    <div className="pad tiny" style={{ paddingTop: 0 }}>No chain selected = all chains. Each result is one order from one chain.</div>
    <div className="pad"><button className="btn accent block" onClick={run}>Find Meals</button></div>
    {res && <div className="card"><select value={sort} onChange={e => setSort(e.target.value as MetricKey)}>{Object.entries(METRIC_LABEL).map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}</select></div>}
    {top.map(({ o }, i) => <div className="card" key={i}>
      <div className="between"><b>{o.chain.name}</b><b>{$(o.price)} <span className="tiny">+ tax {$(o.price * s.taxPct / 100)}</span></b></div>
      {o.items.map((r, j) => <div key={j} className="sub">• {r.label}</div>)}
      <div className="tiny" style={{ margin: '6px 0' }}>{fmt(o.n.cal)} cal · {fmt(o.n.pro)} g protein · {fmt(metrics(o.price, o.n).proPerDollar)} g/$ · {fmt(metrics(o.price, o.n).proPer100Cal)} g / 100 cal</div>
      <div className="flex"><button className="btn" onClick={() => { setCart(toOrder(o)); nav.push(<OrderScreen />) }}>Open in builder</button><button className="btn ghost" onClick={() => nav.push(<AddOrderToDiary order={toOrder(o)} />)}>Add to Diary</button></div>
    </div>)}
    {res && !top.length && <div className="empty">No combination fits. Try a bigger budget or lower protein minimum.</div>}
  </Page>
}
