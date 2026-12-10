import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { allTargets, type Profile, type GoalCfg, type MacroCfg, type Range, type TargetSet } from './calc'
import { sum, type Nut } from './nutrients'

export type Source = 'USDA' | 'USDA Branded' | 'OFF' | 'Custom' | 'Recipe' | 'Fast Food'
export interface Serving { label: string; g: number }
export interface Ingredient { foodId: string; name: string; amount: number; unit: string; grams: number; n: Nut; source?: string; line?: string }
export interface Food {
  id: string; name: string; source: Source; brand?: string
  base: number            // nutrients are per this many grams
  nutrients: Nut
  servings: Serving[]     // first = default
  noGrams?: boolean       // fast food / recipe without real weights: hide g/oz/volume units
  barcode?: string; fav?: 0 | 1; used?: number; uses?: number
  recipe?: { items: Ingredient[]; servings: number }
  chain?: string; tag?: string
}
export const MEAL_GROUPS = ['Uncategorized', 'Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const
export type MealGroup = typeof MEAL_GROUPS[number]
export interface Entry {
  id?: number; date: string; time: number; group: MealGroup; order?: number
  kind: 'food' | 'note' | 'bio'
  foodId?: string; name: string; amount?: number; unit?: string; grams?: number; n?: Nut; source?: string; tag?: string
  text?: string
  bio?: { type: 'weight' | 'bodyfat'; value: number }
  repeatId?: number
}
export interface Day { date: string; waterOz?: number; complete?: boolean; repeatsDone?: number[] }
export interface Meal { id?: number; name: string; items: Ingredient[]; fav?: 0 | 1; ff?: { chain: string; order: unknown; price: number } }
export interface Repeat { id?: number; kind: 'food' | 'meal'; refId: string; name: string; amount: number; unit: string; grams: number; group: MealGroup; days: number[]; from: string }
export interface Fast { id?: number; start: number; end?: number; goalH: number }

class DB extends Dexie {
  foods!: Table<Food, string>
  entries!: Table<Entry, number>
  days!: Table<Day, string>
  meals!: Table<Meal, number>
  repeats!: Table<Repeat, number>
  fasts!: Table<Fast, number>
  kv!: Table<{ key: string; value: any }, string>
  constructor() {
    super('fuelbook')
    this.version(1).stores({
      foods: 'id, name, source, barcode, fav, used', entries: '++id, date, kind, foodId', days: 'date',
      meals: '++id, name', repeats: '++id', fasts: '++id, start', kv: 'key',
    })
  }
}
export const db = new DB()

// ---------- settings ----------
export type SummaryPage = 'energy' | 'macros' | 'highlight' | 'score'
export type DashCard = 'macros' | 'weightGoal' | 'weightChart' | 'streak' | 'energy' | 'fasting'
export interface ChartCfg { id: string; metric: string; days: number }
export interface Settings {
  profile: Profile; goal: GoalCfg; macros: MacroCfg; overrides: Record<string, Range>; scoreExclude: string[]
  highlighted: string[]; summaryPages: SummaryPage[]; dashCards: DashCard[]; charts: ChartCfg[]
  colors: { accent: string; link: string; energy: string; protein: string; netCarbs: string; fat: string }
  theme: 'navy' | 'black'
  units: 'imperial' | 'metric'
  water: { goalOz: number; glassOz: number; hideTip?: boolean }
  apiKey: string; taxPct: number; lastBackup?: number; showRemaining: boolean
  fasting: { enabled: boolean; onDash: boolean; onDiary: boolean; askStop: boolean; countDown: boolean; goalH: number; schedule: { days: number[]; start: string; hours: number } | null }
  ffPrices: Record<string, number>   // "chain/item/size" or "chain/item/combo" or "chain/item/group/option" -> my price
}
export const DEFAULTS: Settings = {
  profile: { age: 0, weightLb: 0, heightIn: 0 },   // empty until the user fills in Profile
  goal: { goalLb: 0, rateLb: 1, activity: 'moderate', bmr: 'mifflin', tef: false },
  macros: { mode: 'ratios', ratios: { p: 25, c: 45, f: 30 }, fixed: { p: 150, c: 200, f: 70 }, keto: { c: 25, p: 150 } },
  overrides: {}, scoreExclude: [],
  highlighted: ['fiber', 'iron', 'calcium', 'vitA', 'vitC', 'b12', 'folate', 'potassium'],
  summaryPages: ['energy', 'macros', 'highlight', 'score'],
  dashCards: ['macros', 'weightGoal', 'weightChart', 'streak', 'energy', 'fasting'],
  charts: [{ id: 'c1', metric: 'calories', days: 28 }, { id: 'c2', metric: 'weight', days: 28 }],
  colors: { accent: '#ff6b35', link: '#3dbfae', energy: '#ffc4ae', protein: '#b8ebc6', netCarbs: '#aee9ef', fat: '#f3d2f6' },
  theme: 'navy', units: 'imperial', water: { goalOz: 64, glassOz: 8 }, apiKey: '', taxPct: 8.25, showRemaining: true,
  fasting: { enabled: true, onDash: true, onDiary: true, askStop: true, countDown: false, goalH: 16, schedule: null },
  ffPrices: {},
}

export function useSettings(): Settings {
  const v = useLiveQuery(() => db.kv.get('settings'), [])
  return { ...DEFAULTS, ...(v?.value ?? {}) }
}
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULTS, ...((await db.kv.get('settings'))?.value ?? {}) }
}
export async function saveSettings(patch: Partial<Settings>) {
  await db.transaction('rw', db.kv, async () => {
    const cur = (await db.kv.get('settings'))?.value ?? {}
    await db.kv.put({ key: 'settings', value: { ...cur, ...patch } })
  })
}
type Group = 'profile' | 'goal' | 'macros' | 'water' | 'fasting'
/** Merges into one settings group using the stored value, not the screen's copy: on a phone, blurring one field and
 *  tapping the next saves twice before React re-renders, and spreading the stale copy wiped the earlier save. */
export async function saveIn<K extends Group>(key: K, patch: Partial<Settings[K]> | ((cur: Settings[K]) => Partial<Settings[K]>)) {
  await db.transaction('rw', db.kv, async () => {
    const all = (await db.kv.get('settings'))?.value ?? {}
    const cur = { ...DEFAULTS[key], ...all[key] } as Settings[K]
    await db.kv.put({ key: 'settings', value: { ...all, [key]: { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) } } })
  })
}
export function targetsOf(s: Settings): TargetSet { return allTargets(s.profile, s.goal, s.macros, s.overrides) }

// ---------- dates ----------
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const parseIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d) }
export function dateLabel(s: string) {
  const t = today()
  if (s === t) return 'Today'
  if (s === addDays(t, -1)) return 'Yesterday'
  if (s === addDays(t, 1)) return 'Tomorrow'
  return parseIso(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

// ---------- totals ----------
export const FLOZ_G = 29.5735
export function dayTotals(entries: Entry[], day?: Day): Nut {
  const t = sum(entries.filter(e => e.kind === 'food' && e.n).map(e => e.n!))
  if (day?.waterOz) t.water = (t.water ?? 0) + day.waterOz * FLOZ_G
  return t
}
export async function totalsFor(date: string): Promise<Nut> {
  const [es, d] = await Promise.all([db.entries.where('date').equals(date).toArray(), db.days.get(date)])
  return dayTotals(es, d)
}

// ---------- logging ----------
export async function logFood(food: Food, grams: number, amount: number, unit: string, date: string, group: MealGroup, time = Date.now(), extra: Partial<Entry> = {}) {
  const f = grams / food.base
  const n: Nut = {}
  for (const k in food.nutrients) n[k] = food.nutrients[k] * f
  await cacheFood(food, true)
  return db.entries.add({ date, time, group, kind: 'food', foodId: food.id, name: food.name, amount, unit, grams, n, source: food.source, tag: food.tag, ...extra })
}

/** Keep every viewed/logged food on the device so it works offline. */
export async function cacheFood(food: Food, used = false) {
  const prev = await db.foods.get(food.id)
  await db.foods.put({ ...prev, ...food, fav: prev?.fav ?? food.fav ?? 0, used: used ? Date.now() : prev?.used, uses: (prev?.uses ?? 0) + (used ? 1 : 0) })
}

export async function logWeight(date: string, lb: number) {
  await db.entries.add({ date, time: Date.now(), group: 'Uncategorized', kind: 'bio', name: 'Weight', bio: { type: 'weight', value: lb } })
  const latest = (await db.entries.where('kind').equals('bio').toArray()).filter(e => e.bio?.type === 'weight').sort((a, b) => b.date.localeCompare(a.date) || b.time - a.time)[0]
  if (latest) await saveIn('profile', { weightLb: latest.bio!.value })
}

export async function setWater(date: string, oz: number) {
  const d = (await db.days.get(date)) ?? { date }
  await db.days.put({ ...d, waterOz: Math.max(0, oz) })
}

/** Auto-add scheduled repeat items to a day (only for today and past days since the repeat was made). */
export async function applyRepeats(date: string) {
  if (date > today()) return
  const reps = await db.repeats.toArray()
  const d = (await db.days.get(date)) ?? { date }
  const done = new Set(d.repeatsDone ?? [])
  const wd = parseIso(date).getDay()
  let changed = false
  for (const r of reps) {
    if (done.has(r.id!) || date < r.from || !r.days.includes(wd)) continue
    done.add(r.id!); changed = true
    if (r.kind === 'food') {
      const food = await db.foods.get(r.refId)
      if (food) await logFood(food, r.grams, r.amount, r.unit, date, r.group, Date.now(), { repeatId: r.id })
    } else {
      const meal = await db.meals.get(Number(r.refId))
      if (meal) await logMeal(meal, date, r.group, Date.now(), r.id)
    }
  }
  if (changed) await db.days.put({ ...d, repeatsDone: [...done] })
}

export async function logMeal(meal: Meal, date: string, group: MealGroup, time = Date.now(), repeatId?: number) {
  await db.entries.bulkAdd(meal.items.map(i => ({ date, time, group, kind: 'food' as const, foodId: i.foodId, name: i.name, amount: i.amount, unit: i.unit, grams: i.grams, n: i.n, source: i.source, tag: meal.ff ? `Fast Food · ${meal.ff.chain}` : undefined, repeatId })))
}

// ---------- backup ----------
export async function exportBackup() {
  const data: Record<string, unknown[]> = {}
  for (const t of db.tables) data[t.name] = await t.toArray()
  const blob = new Blob([JSON.stringify({ app: 'fuelbook', version: 1, exported: new Date().toISOString(), data })], { type: 'application/json' })
  const name = `fuelbook-backup-${today()}.json`
  const file = new File([blob], name, { type: 'application/json' })
  // iOS: the share sheet lets you "Save to Files"; fall back to a download link elsewhere.
  if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {})
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click() }
  await saveSettings({ lastBackup: Date.now() })
}

export async function importBackup(file: File) {
  const json = JSON.parse(await file.text())
  if (json?.app !== 'fuelbook' || typeof json.data !== 'object') throw new Error('Not a Fuelbook backup file')
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      if (!Array.isArray(json.data[t.name])) continue
      await t.clear(); await t.bulkPut(json.data[t.name])
    }
  })
}

// ---------- display units (data is always stored in lb and fl oz) ----------
export const metric = (s: Settings) => s.units === 'metric'
export const wU = (s: Settings) => (metric(s) ? 'kg' : 'lbs')
export const wOut = (lb: number, s: Settings) => (metric(s) ? lb * 0.45359237 : lb)
export const wIn = (v: number, s: Settings) => (metric(s) ? v / 0.45359237 : v)
export const volU = (s: Settings) => (metric(s) ? 'ml' : 'fl oz')
export const volOut = (oz: number, s: Settings) => (metric(s) ? oz * FLOZ_G : oz)
export const volIn = (v: number, s: Settings) => (metric(s) ? v / FLOZ_G : v)
