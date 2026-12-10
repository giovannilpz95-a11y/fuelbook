// Fast food order math: price, nutrition and value metrics for a configured item.
import type { FFChain, FFItem, FFN } from './fftypes'
import { derive, type Nut } from './nutrients'
import type { Food } from './db'

// logo: the chain's own site icon, loaded from its server (never copied); without one the picker shows initials
export const CHAINS: { id: string; name: string; ready: boolean; logo?: string }[] = [
  { id: 'whataburger', name: 'Whataburger', ready: true, logo: 'https://whataburger.com/assets/images/favIcons/apple-touch-icon.png' },
  { id: 'chick-fil-a', name: 'Chick-fil-A', ready: true, logo: 'https://www.chick-fil-a.com/wp-content/themes/cfa/favicon/apple-touch-icon.png' },
  { id: 'mcdonalds', name: "McDonald's", ready: true, logo: 'https://www.mcdonalds.com/content/dam/sites/usa/nfl/icons/arches-logo_108x108.jpg' },
  { id: 'taco-bell', name: 'Taco Bell', ready: true, logo: 'https://www.tacobell.com/_static/icons/favicon.ico' },
  { id: 'panda-express', name: 'Panda Express', ready: true },
  { id: 'popeyes', name: 'Popeyes', ready: true },
  { id: 'sonic', name: 'Sonic Drive-In', ready: true, logo: 'https://www.sonicdrivein.com/brands/sdi/android-chrome-512x512.png' },
  { id: 'burger-king', name: 'Burger King', ready: true, logo: 'https://www.bk.com/favicon.ico' },
  { id: 'jack-in-the-box', name: 'Jack in the Box', ready: true, logo: 'https://www.jackinthebox.com/apple-touch-icon.png' },
  { id: 'raising-canes', name: "Raising Cane's", ready: true, logo: 'https://images.prismic.io/raisingcanes/93a74859-268e-46ce-aa54-653a804c82cd_raising-canes-web-logo_0825_square.png?auto=compress%2Cformat&fit=max&w=256' },
  { id: 'churchs-texas-chicken', name: "Church's Texas Chicken", ready: true, logo: 'https://cdn.churchs.com/images/at6verwz/production/3cda5beb0782cf34c29b3a40d2564643b5ab3efc-309x309.png' },
  { id: 'kfc', name: 'KFC', ready: true, logo: 'https://www.kfc.com/favicon/default/apple-touch-icon.png' },
  { id: 'wingstop', name: 'Wingstop', ready: true, logo: 'https://www.wingstop.com/assets/images/wingstop_logo.ico' },
  { id: 'golden-chick', name: 'Golden Chick', ready: true, logo: 'https://goldenchick.com/apple-touch-icon.png' },
  { id: 'in-n-out', name: 'In-N-Out Burger', ready: true },
  { id: 'five-guys', name: 'Five Guys', ready: true, logo: 'https://www.fiveguys.com/wp-content/uploads/2024/11/logo-five-guys-square.svg' },
  { id: 'braums', name: "Braum's", ready: true, logo: 'https://www.braums.com/wp-content/uploads/2023/08/cropped-2023-B-Cone-RGB-180x180.png' },
  { id: 'dairy-queen', name: 'Dairy Queen', ready: true, logo: 'https://dairyqueen-prod.dotcdn.io/application/images/favicons/apple-touch-icon-152x152.png' },
  { id: 'freddys', name: "Freddy's", ready: true, logo: 'https://www.freddys.com/themes/custom/freddys/favicon/apple-icon-180x180.png' },
  { id: 'taco-cabana', name: 'Taco Cabana', ready: true, logo: 'https://www.tacocabana.com/wp-content/uploads/2022/04/cropped-TC-Logo_Knockout_favicon_512x512-2-180x180.jpg' },
  { id: 'wendys', name: "Wendy's", ready: true, logo: 'https://www.wendys.com/themes/custom/wendys_main/favicons/apple-touch-icon-180x180.png' },
  { id: 'torchys-tacos', name: "Torchy's Tacos", ready: true, logo: 'https://deo-tenant-media.s3.bhs.io.cloud.ovh.net/7d540a9ff2c42fe21ace7659553f071a/touch-icons/d104e50ac16a6788578e73bc69a7b9f5ecfe81b8/apple-180.png' },
  { id: 'taco-bueno', name: 'Taco Bueno', ready: true, logo: 'https://tacobueno.com/wp-content/uploads/2026/05/cropped-Taco-bueno-1-180x180.png' },
  { id: 'cava', name: 'CAVA', ready: true, logo: 'https://cava.com/favicon.svg' },
  { id: 'pei-wei', name: 'Pei Wei Asian Kitchen', ready: true, logo: 'https://www.peiwei.com/wp-content/uploads/cropped-favicon-201x201.png' },
  { id: 'fuzzys-taco-shop', name: "Fuzzy's Taco Shop", ready: true, logo: 'https://llp-assets.meetsoci.com/live/assets/fuzzytacosites/local/locations/images/cropped-fuzzys-favicon-192x192.jpeg' },
  { id: 'jimmy-johns', name: "Jimmy John's", ready: true, logo: 'https://www.jimmyjohns.com/icons/logo.png' },
  { id: 'jersey-mikes', name: "Jersey Mike's Subs", ready: true, logo: 'https://www.jerseymikes.com/apple-touch-icon-180x180.png' },
  { id: 'schlotzskys', name: "Schlotzsky's", ready: true, logo: 'https://www.schlotzskys.com/favicon.ico' },
  { id: 'subway', name: 'Subway', ready: true },
  { id: 'mcalisters', name: "McAlister's Deli", ready: true, logo: 'https://images.ctfassets.net/zqt8tllj2cy0/27PqwnxoRacmn9i4mBertB/a54bb40bf6250bc8827ea5106b4592d4/mcalisters.svg' },
  { id: 'arbys', name: "Arby's", ready: true, logo: 'https://www.arbys.com/brands/arbys/apple-touch-icon.png' },
  { id: 'panera', name: 'Panera Bread', ready: true, logo: 'https://www.panerabread.com/content/dam/library/device/favicon-48x48.png' },
  { id: 'starbucks', name: 'Starbucks', ready: true, logo: 'https://www.starbucks.com/weblx/images/icons/apple-touch-icon.png' },
  { id: 'firehouse-subs', name: 'Firehouse Subs', ready: true },
  { id: 'dutch-bros', name: 'Dutch Bros', ready: true, logo: 'https://www.dutchbros.com/favicon/apple-touch-icon.png' },
  { id: 'jasons-deli', name: "Jason's Deli", ready: true, logo: 'https://www.jasonsdeli.com/_nuxt/icons/icon_512x512.a23c9e.png' },
  { id: 'shipley-donuts', name: 'Shipley Do-Nuts', ready: true, logo: 'https://shipleydonuts.com/favicon-64.png' },
  { id: 'smoothie-king', name: 'Smoothie King', ready: true, logo: 'https://www.smoothieking.com/favicon.ico' },
  { id: 'little-caesars', name: 'Little Caesars', ready: true, logo: 'https://littlecaesars.com/icon-512x512.png' },
  { id: 'tropical-smoothie-cafe', name: 'Tropical Smoothie Cafe', ready: true, logo: 'https://www.tropicalsmoothiecafe.com/favicon.ico' },
  { id: 'pizza-hut', name: 'Pizza Hut', ready: true, logo: 'https://www.pizzahut.com/assets/ng/images/branding/phase-4/PH-US-Favicon-192x192.png' },
  { id: 'krispy-kreme', name: 'Krispy Kreme', ready: true, logo: 'https://www.krispykreme.com/favicon.ico?favicon.3ry4x92k_l0bc.ico' },
  { id: 'papa-johns', name: "Papa John's", ready: true, logo: 'https://www.papajohns.com/ak-failover/assets/favicons/apple-touch-icon.png' },
  { id: 'chilis', name: "Chili's", ready: true, logo: 'https://www.chilis.com/favicon.ico' },
  { id: 'applebees', name: "Applebee's", ready: true, logo: 'https://assets.restaurants.applebees.com/images/favicon.png' },
  { id: 'texas-roadhouse', name: 'Texas Roadhouse', ready: true, logo: 'https://www.texasroadhouse.com/themes/texasroadhouse/favicon/apple-touch-icon.png' },
  { id: 'dominos', name: "Domino's", ready: true, logo: 'https://www.dominos.com/static/1.122.1/images/favicons/favicon144.png' },
  { id: 'olive-garden', name: 'Olive Garden', ready: true, logo: 'https://media.olivegarden.com/images/OG_Redesign_Assets/OG_Logo.svg' },
  { id: 'ihop', name: 'IHOP', ready: true, logo: 'https://www.ihop.com/~/media/ihop/images/icons/apple-touch-icon.png' },
  { id: 'chipotle', name: 'Chipotle', ready: true, logo: 'https://www.chipotle.com/etc.clientlibs/cmgaemacs/clientlibs/clientlib-base/resources/apple-touch-icon-180x180.png' },
]
export const initials = (name: string) => name.replace(/[^A-Za-z ]/g, '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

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
