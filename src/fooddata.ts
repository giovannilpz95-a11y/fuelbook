import { db, cacheFood, type Food, type Serving } from './db'
import { NUTRIENTS, derive, type Nut } from './nutrients'

// ---------- bundled USDA (SR Legacy + Foundation) ----------
type Row = [number, string, 'F' | 'S', (number | null)[], [string, number][]]
let usda: { ids: string[]; rows: Row[]; lower: string[] } | null = null
let loading: Promise<void> | null = null

export function loadUSDA() {
  loading ??= fetch('data/usda.json').then(r => r.json()).then(j => {
    usda = { ids: j.nutrients, rows: j.foods, lower: j.foods.map((f: Row) => f[1].toLowerCase()) }
  })
  return loading
}

export function usdaFood(row: Row): Food {
  const n: Nut = {}
  row[3].forEach((v, i) => { if (v != null) n[usda!.ids[i]] = v })
  const servings: Serving[] = row[4].map(([label, g]) => ({ label, g }))
  servings.push({ label: '100 g', g: 100 })
  return { id: `usda:${row[0]}`, name: row[1], source: 'USDA', base: 100, nutrients: derive(n), servings }
}

export function allUSDA(): Food[] { return usda ? usda.rows.map(usdaFood) : [] }

export async function searchUSDA(q: string, limit = 60): Promise<Food[]> {
  await loadUSDA()
  const toks = q.toLowerCase().split(/[\s,]+/).filter(Boolean)
  if (!toks.length) return []
  const hits: [number, number][] = []
  usda!.lower.forEach((name, i) => {
    if (!toks.every(t => name.includes(t))) return
    // rank: name starts with first token, Foundation data, then shorter names
    const score = (name.startsWith(toks[0]) ? 0 : 1000) + (usda!.rows[i][2] === 'F' ? 0 : 200) + name.length + (name.includes('raw') ? -20 : 0)
    hits.push([score, i])
  })
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(([, i]) => usdaFood(usda!.rows[i]))
}

export async function localFoods(): Promise<Food[]> { return db.foods.toArray() }

export function matchLocal(foods: Food[], q: string) {
  const toks = q.toLowerCase().split(/[\s,]+/).filter(Boolean)
  return foods.filter(f => toks.every(t => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(t)))
}

// ---------- units ----------
const VOL: Record<string, number> = { cup: 236.588, tbsp: 14.787, tsp: 4.929, ml: 1, 'fl oz': 29.5735 }
const VOL_ALIASES: [RegExp, string][] = [[/\bcups?\b/, 'cup'], [/\b(tbsp|tablespoons?)\b/, 'tbsp'], [/\b(tsp|teaspoons?)\b/, 'tsp'], [/\bfl ?oz\b/, 'fl oz'], [/\bml\b/, 'ml']]

/** g per ml from the first volume portion, if any. */
export function density(f: Food): number | null {
  for (const s of f.servings) {
    const m = s.label.toLowerCase().match(/^([\d.\/]+)\s+(.*)$/)
    if (!m) continue
    for (const [re, u] of VOL_ALIASES) if (re.test(m[2])) return s.g / (parseFloat(m[1]) * VOL[u])
  }
  return null
}

export interface UnitOpt { label: string; g: number; approx?: boolean }
/** Serving choices: the food's portions, then g/oz and volume units. */
export function unitOptions(f: Food): UnitOpt[] {
  const o: UnitOpt[] = f.servings.map(s => ({ label: s.label, g: s.g }))
  if (f.noGrams) return o
  o.push({ label: 'g', g: 1 }, { label: 'oz', g: 28.3495 })
  const d = density(f)
  for (const u of ['cup', 'tbsp', 'tsp', 'ml']) o.push({ label: u, g: VOL[u] * (d ?? 1), approx: d == null })
  return o
}

export const SOURCE_TAG: Record<string, string> = { USDA: 'USDA', 'USDA Branded': 'USDA Branded', OFF: 'OFF', Custom: 'Custom', Recipe: 'Custom', 'Fast Food': 'Fast Food' }

// ---------- USDA FoodData Central API (branded + barcode) ----------
function fdcNutrients(list: { nutrientNumber?: string; value?: number; nutrient?: { number: string }; amount?: number }[]): Nut {
  const byNum: Record<string, number> = {}
  for (const x of list ?? []) {
    const num = x.nutrientNumber ?? x.nutrient?.number, v = x.value ?? x.amount
    if (num && v != null) byNum[num] ??= v
  }
  const n: Nut = {}
  for (const d of NUTRIENTS) for (const num of d.usda) if (byNum[num] != null) { n[d.id] = byNum[num]; break }
  if (n.vitD == null && byNum['324'] != null) n.vitD = byNum['324'] * 0.025
  return derive(n)
}

function brandedFood(x: any): Food {
  const servings: Serving[] = []
  const unit = (x.servingSizeUnit ?? '').toLowerCase()
  if (x.servingSize && (unit === 'g' || unit === 'grm' || unit === 'ml' || unit === 'mlt'))
    servings.push({ label: x.householdServingFullText ? `${x.householdServingFullText} (${x.servingSize} ${unit.startsWith('m') ? 'ml' : 'g'})` : `${x.servingSize} ${unit.startsWith('m') ? 'ml' : 'g'}`, g: x.servingSize })
  servings.push({ label: '100 g', g: 100 })
  const name = titleCase(x.description ?? 'Unknown')
  return { id: `fdc:${x.fdcId}`, name: x.brandName || x.brandOwner ? `${titleCase(x.brandName || x.brandOwner)}, ${name}` : name, brand: x.brandOwner, source: 'USDA Branded', base: 100, nutrients: fdcNutrients(x.foodNutrients), servings, barcode: x.gtinUpc }
}
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())

export async function searchBranded(q: string, key: string): Promise<Food[]> {
  if (!key || !navigator.onLine) return []
  const r = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}&dataType=Branded&pageSize=25&query=${encodeURIComponent(q)}`)
  if (!r.ok) throw new Error(r.status === 403 ? 'USDA API key rejected' : `USDA search failed (${r.status})`)
  return ((await r.json()).foods ?? []).map(brandedFood)
}

const codeVariants = (code: string) => {
  const c = code.replace(/\D/g, '')
  return [...new Set([c, c.padStart(12, '0'), c.padStart(13, '0'), c.replace(/^0+/, '')])]
}

export async function lookupBarcode(code: string, key: string): Promise<Food | null> {
  const variants = codeVariants(code)
  const cached = await db.foods.where('barcode').anyOf(variants).first()
  if (cached) return cached
  if (key) {
    try {
      const r = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}&dataType=Branded&pageSize=10&query=${encodeURIComponent(code)}`)
      if (r.ok) {
        const hit = ((await r.json()).foods ?? []).find((x: any) => variants.includes(String(x.gtinUpc ?? '').replace(/\D/g, '')) || variants.includes(String(x.gtinUpc ?? '').replace(/^0+/, '')))
        if (hit) { const f = brandedFood(hit); f.barcode = code; await cacheFood(f); return f }
      }
    } catch { /* fall through to Open Food Facts */ }
  }
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`)
  if (!r.ok) return null
  const j = await r.json()
  if (j.status !== 1 || !j.product) return null
  const f = offFood(j.product, code)
  await cacheFood(f)
  return f
}

function offFood(p: any, code: string): Food {
  const m = p.nutriments ?? {}
  const g = (k: string, mult = 1) => (m[`${k}_100g`] != null && m[`${k}_100g`] !== '' ? Number(m[`${k}_100g`]) * mult : undefined)
  const raw: Record<string, number | undefined> = {
    energy: g('energy-kcal') ?? (g('energy') != null ? g('energy')! / 4.184 : undefined),
    protein: g('proteins'), carbs: g('carbohydrates'), fat: g('fat'), fiber: g('fiber'), sugars: g('sugars'),
    addedSugars: g('added-sugars'), sfa: g('saturated-fat'), trans: g('trans-fat'), mufa: g('monounsaturated-fat'), pufa: g('polyunsaturated-fat'),
    cholesterol: g('cholesterol', 1000), sodium: g('sodium', 1000), calcium: g('calcium', 1000), iron: g('iron', 1000),
    potassium: g('potassium', 1000), magnesium: g('magnesium', 1000), zinc: g('zinc', 1000), vitC: g('vitamin-c', 1000),
    vitA: g('vitamin-a', 1e6), vitD: g('vitamin-d', 1e6), b12: g('vitamin-b12', 1e6), caffeine: g('caffeine', 1000), starch: g('starch'),
  }
  const n: Nut = {}
  for (const k in raw) if (raw[k] != null && !isNaN(raw[k]!)) n[k] = raw[k]!
  const servings: Serving[] = []
  if (p.serving_quantity) servings.push({ label: p.serving_size || `${p.serving_quantity} g`, g: Number(p.serving_quantity) })
  servings.push({ label: '100 g', g: 100 })
  const name = [p.brands?.split(',')[0], p.product_name].filter(Boolean).join(', ') || `Product ${code}`
  return { id: `off:${code}`, name, source: 'OFF', base: 100, nutrients: derive(n), servings, barcode: code }
}

// ---------- recipe ingredient matching ----------
const sing = (w: string) => w.replace(/(oes|ies)$/, m => (m === 'ies' ? 'y' : 'o')).replace(/([^s])s$/, '$1')
const ODD = /\b(yolk|white|dried|powder|dehydrated|frozen|canned|babyfood|infant|imitation|substitute|flour|juice|sauce|yogurt|cheese|soup|mix|bar|candies|cereal|formula)\b/g
const VOLUME = ['cup', 'tbsp', 'tsp', 'ml']

/** Best food for a pasted ingredient: head noun first, plain forms, and a portion that fits the unit. */
export async function matchIngredient(text: string, unit?: string): Promise<Food | undefined> {
  const toks = text.toLowerCase().split(/[\s,]+/).filter(Boolean).map(sing)
  if (!toks.length) return
  const head = toks[toks.length - 1]
  let cands = await searchUSDA(toks.join(' '), 80)
  if (cands.length < 5) cands = [...cands, ...(await searchUSDA(toks.slice(-2).join(' '), 80)), ...(await searchUSDA(head, 120))]
  const score = (f: Food) => {
    const name = f.name.toLowerCase()
    const segs = name.split(',').map(x => x.trim().split(/\s+/).map(sing))
    let s = 0
    if (segs[0].includes(head)) s += 60
    else if (segs[1]?.includes(head)) s += 45
    if (segs[0][0] === head) s += 20
    for (const w of toks) if (w !== head && name.includes(w)) s += 12
    if (segs[1] && !segs[1].some(w => toks.includes(w))) s -= 12
    for (const w of name.match(ODD) ?? []) if (!toks.includes(sing(w))) s -= 45
    for (const w of name.match(/\b(reduced|low|lowfat|nonfat|fat-free|unsalted|light|diet|sweetened|flavored|breaded|fried|roll|deli|smoked|cured|seasoned|buttermilk)\b/g) ?? []) if (!toks.includes(w)) s -= 20
    if (/\braw\b/.test(name)) s += 8
    if (unit && VOLUME.includes(unit)) s += density(f) != null ? 70 : -30
    if (unit && !VOLUME.includes(unit) && !['g', 'oz'].includes(unit) && f.servings.some(p => p.label.toLowerCase().includes(unit))) s += 30
    return s - name.length / 8
  }
  return cands.sort((a, b) => score(b) - score(a))[0]
}
