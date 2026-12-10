// Fast food order math: price, nutrition and value metrics for a configured item.
import type { FFChain, FFItem, FFN } from './fftypes'
import { derive, type Nut } from './nutrients'
import type { Food } from './db'

export const CHAINS: { id: string; name: string; ready: boolean }[] = [
  { id: 'whataburger', name: 'Whataburger', ready: true },
  { id: 'chick-fil-a', name: 'Chick-fil-A', ready: true },
  { id: 'mcdonalds', name: "McDonald's", ready: false },
  { id: 'taco-bell', name: 'Taco Bell', ready: false },
  { id: 'panda-express', name: 'Panda Express', ready: false },
  { id: 'popeyes', name: 'Popeyes', ready: false },
  { id: 'chipotle', name: 'Chipotle', ready: false },
]

const cache: Record<string, Promise<FFChain | null>> = {}
export function loadChain(id: string): Promise<FFChain | null> {
  cache[id] ??= fetch(`data/fastfood/${id}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null)
  return cache[id]
}
export async function loadReady() { return (await Promise.all(CHAINS.filter(c => c.ready).map(c => loadChain(c.id)))).filter(Boolean) as FFChain[] }

export interface OrderItem { chain: string; item: string; size: string; combo?: { side: string; drink: string }; sel: Record<string, Record<string, number>>; qty: number }
export interface Order { name?: string; items: OrderItem[] }
export type Prices = Record<string, number>

/** A meal is offered for every size unless sizePrices lists only some sizes. */
export const comboOK = (it: FFItem, size: string) => !!it.combo && (!it.combo.sizePrices || size in it.combo.sizePrices)

export function defaultItem(chain: FFChain, it: FFItem, size?: string, combo = false): OrderItem {
  const sel: OrderItem['sel'] = {}
  for (const g of it.groups ?? []) sel[g.id] = Object.fromEntries(g.options.filter(o => o.default).map(o => [o.id, 1]))
  return { chain: chain.id, item: it.id, size: size ?? it.sizes[0].id, combo: combo && comboOK(it, size ?? it.sizes[0].id) ? { side: it.combo!.side.default, drink: it.combo!.drink.default } : undefined, sel, qty: 1 }
}

const add = (a: FFN, b: Partial<FFN> | undefined, k = 1) => { if (b) for (const key in b) (a as any)[key] = ((a as any)[key] ?? 0) + (b as any)[key] * k }
export const priceKey = (chain: string, item: string, part: string) => `${chain}/${item}/${part}`

export interface Calc { price: number; n: FFN; est: boolean; edited: boolean; label: string; item: FFItem }
export function calcItem(chain: FFChain, oi: OrderItem, prices: Prices): Calc | null {
  const it = chain.items.find(i => i.id === oi.item)
  if (!it) return null
  const size = it.sizes.find(s => s.id === oi.size) ?? it.sizes[0]
  const n: FFN = { cal: 0, pro: 0, fat: 0, carb: 0 }
  add(n, size.n)
  let edited = false
  const P = (key: string, est: number) => { const v = prices[key]; if (v != null) { edited = true; return v } return est }
  let price = 0, est = size.nSrc === 'est'
  const parts: string[] = [it.sizes.length > 1 ? `${size.name}` : '']
  if (oi.combo && it.combo && comboOK(it, size.id)) {
    price = P(priceKey(chain.id, it.id, `combo-${size.id}`), it.combo.sizePrices?.[size.id] ?? it.combo.price)
    for (const pick of [oi.combo.side, oi.combo.drink]) {
      const [ci, cs] = pick.split(':')
      const ch = [...it.combo.side.choices, ...it.combo.drink.choices].find(c => c.item === ci && c.size === cs)
      const ci2 = chain.items.find(i => i.id === ci), cs2 = ci2?.sizes.find(s => s.id === cs)
      if (cs2) { add(n, cs2.n); est ||= cs2.nSrc === 'est'; parts.push(`${cs2.name !== 'Regular' ? cs2.name + ' ' : ''}${ci2!.name}`) }
      price += ch?.upcharge ?? 0
    }
    parts[0] = `${parts[0]} ${it.combo.name ?? 'Meal'}`.trim()
  } else price = P(priceKey(chain.id, it.id, size.id), size.price)
  for (const g of it.groups ?? []) {
    const swapped = g.options.some(o => !o.default && (oi.sel[g.id]?.[o.id] ?? 0) > 0)
    for (const o of g.options) {
      const q = oi.sel[g.id]?.[o.id] ?? 0
      const extra = q - (o.default ? 1 : 0)
      if (!extra) continue
      add(n, o.n, extra)
      price += P(priceKey(chain.id, it.id, o.id), o.price ?? 0) * extra
      est ||= o.nSrc === 'est'
      if (q || !swapped) parts.push(q > 1 ? `${q}× ${o.name}` : q ? o.name : `no ${o.name.replace(/^(regular|add)\s+/i, '')}`)
    }
  }
  const k = oi.qty || 1
  const nk: FFN = { cal: 0, pro: 0, fat: 0, carb: 0 }
  add(nk, n, k)
  for (const key in nk) (nk as any)[key] = Math.max(0, (nk as any)[key])
  return { price: price * k, n: nk, est, edited, label: parts.filter(Boolean).join(', '), item: it }
}

export function sumCalcs(cs: (Calc | null)[]) {
  const n: FFN = { cal: 0, pro: 0, fat: 0, carb: 0 }
  let price = 0
  for (const c of cs) if (c) { add(n, c.n); price += c.price }
  return { n, price }
}

export function metrics(price: number, n: FFN) {
  return {
    proPerDollar: price ? n.pro / price : 0,
    dollarPerPro: n.pro ? price / n.pro : Infinity,
    calPerDollar: price ? n.cal / price : 0,
    dollarPer100Cal: n.cal ? (price / n.cal) * 100 : Infinity,
    proPer100Cal: n.cal ? (n.pro / n.cal) * 100 : 0,
  }
}
export type MetricKey = 'proPerDollar' | 'dollarPerPro' | 'calPerDollar' | 'dollarPer100Cal' | 'proPer100Cal' | 'price' | 'cal' | 'pro'
export const METRIC_LABEL: Record<MetricKey, string> = { proPerDollar: 'Protein per $', dollarPerPro: '$ per g protein', calPerDollar: 'Calories per $', dollarPer100Cal: '$ per 100 cal', proPer100Cal: 'Protein per 100 cal', price: 'Price', cal: 'Calories', pro: 'Protein' }
export const metricOf = (k: MetricKey, price: number, n: FFN) => (k === 'price' ? price : k === 'cal' ? n.cal : k === 'pro' ? n.pro : metrics(price, n)[k])

export function toNut(n: FFN): Nut {
  const o: Nut = {}
  const map: [keyof FFN, string][] = [['cal', 'energy'], ['pro', 'protein'], ['fat', 'fat'], ['sat', 'sfa'], ['trans', 'trans'], ['chol', 'cholesterol'], ['sod', 'sodium'], ['carb', 'carbs'], ['fib', 'fiber'], ['sug', 'sugars'], ['add', 'addedSugars']]
  for (const [a, b] of map) if (n[a] != null) o[b] = n[a]!
  return derive(o)
}

export function orderFood(chainName: string, name: string, n: FFN, id: string): Food {
  return { id, name, source: 'Fast Food', base: 1, noGrams: true, nutrients: toNut(n), servings: [{ label: '1 order', g: 1 }], chain: chainName, tag: `Fast Food · ${chainName}` }
}

// ---------- pictures ----------
// shortcut: emoji stand in for food photos (the chains' photos are theirs to use); swap for real images if you add your own.
const PICS: [RegExp, string][] = [
  [/shake|malt|sundae|cone|ice cream|frosted|float/, '🍦'], [/coffee|latte|mocha|cappuccino|espresso|cold brew/, '☕'],
  [/lemonade/, '🍋'], [/\btea\b|sunjoy/, '🍵'], [/juice/, '🧃'], [/\bmilk\b/, '🥛'], [/water/, '💧'],
  [/coke|coca|cola|sprite|dr\.? pepper|fanta|barq|root beer|powerade|hi-c|soda|mello|punch/, '🥤'],
  [/burrito|taquito|wrap/, '🌯'], [/taco|quesadilla/, '🌮'], [/soup/, '🍲'], [/salad|kale/, '🥗'],
  [/fries|\bfry\b/, '🍟'], [/onion ring/, '🧅'], [/\bbuns?\b|bread|toast/, '🍞'], [/hash brown|potato|chips/, '🥔'],
  [/\bmac\b/, '🧀'], [/pancake/, '🥞'], [/biscuit|croissant|muffin|bagel|minis|cinnamon/, '🥐'], [/grilled cheese/, '🥪'],
  [/burger|sandwich|club|melt|whatachick|deluxe|\bjr\b/, '🍔'], [/tortilla strip|granola|\bnuts?\b|crumb|pepita/, '🥜'],
  [/nugget|strip|tender|wing|chicken|filet/, '🍗'], [/cookie/, '🍪'], [/\bpies?\b/, '🥧'], [/brownie|chocolate/, '🍫'], [/cake/, '🍰'],
  [/fruit|berr/, '🍓'], [/apple/, '🍎'], [/bacon/, '🥓'], [/sausage/, '🌭'], [/\begg/, '🍳'], [/beef|meat|patty/, '🥩'], [/cheese/, '🧀'],
  [/tomato/, '🍅'], [/lettuce|greens|spinach/, '🥬'], [/pickle/, '🥒'], [/onion/, '🧅'], [/jalape|pepper|chili/, '🌶️'], [/avocado|guac/, '🥑'],
  [/honey/, '🍯'], [/butter/, '🧈'], [/sugar|salt/, '🧂'], [/cream\b|half & half/, '🥛'], [/ketchup|mustard|mayo|sauce|ranch|dressing|bbq|vinaigrette|gravy/, '🫙'],
]
const FALLBACK: Record<string, string> = { entree: '🍔', side: '🍟', drink: '🥤', sauce: '🫙', dessert: '🍪', breakfast: '🍳' }
export function pic(name: string, type = 'other'): string {
  const n = name.toLowerCase()
  if (type === 'sauce') return /honey/.test(n) ? '🍯' : '🫙'
  return PICS.find(([re]) => re.test(n))?.[1] ?? FALLBACK[type] ?? '🍽️'
}
const CATS: [RegExp, string][] = [[/breakfast/, '🍳'], [/burger/, '🍔'], [/chicken|entr/, '🍗'], [/kid/, '🧒'], [/side/, '🍟'], [/salad/, '🥗'],
  [/dessert|treat|snack/, '🍪'], [/coffee/, '☕'], [/drink|beverage|shake/, '🥤'], [/sauce|dressing/, '🫙'], [/favorite|limited|deal/, '⭐']]
export function catPic(chain: FFChain, id: string, name: string): string {
  const it = chain.items.find(i => i.category === id)
  return CATS.find(([re]) => re.test(name.toLowerCase()))?.[1] ?? (it ? pic(it.name, it.type) : '🍽️')
}
