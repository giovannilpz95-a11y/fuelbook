// Build public/data/usda.json from the FoodData Central SR Legacy + Foundation JSON downloads.
// Usage: node scripts/build-usda.mjs <sr_legacy.json> <foundation.json>
// Downloads: https://fdc.nal.usda.gov/download-datasets (JSON format)
import { readFileSync, writeFileSync } from 'node:fs'
import { NUTRIENTS } from '../src/nutrients.ts'

const [srPath, fdPath] = process.argv.slice(2)
if (!srPath || !fdPath) throw new Error('usage: node scripts/build-usda.mjs <sr.json> <foundation.json>')

const ids = NUTRIENTS.filter(n => n.usda.length).map(n => n.id)
const r = v => +v.toPrecision(4)

function convert(f, src) {
  const byNum = {}
  for (const fn of f.foodNutrients ?? []) if (fn.amount != null && fn.nutrient?.number) byNum[fn.nutrient.number] ??= fn.amount
  const vals = ids.map(id => {
    for (const num of NUTRIENTS.find(n => n.id === id).usda) if (byNum[num] != null) return r(byNum[num])
    return null
  })
  const at = id => ids.indexOf(id)
  if (vals[at('vitD')] == null && byNum['324'] != null) vals[at('vitD')] = r(byNum['324'] * 0.025) // IU -> µg
  if (vals[at('energy')] == null && vals[at('protein')] != null && vals[at('fat')] != null && vals[at('carbs')] != null)
    vals[at('energy')] = r(4 * vals[at('protein')] + 9 * vals[at('fat')] + 4 * vals[at('carbs')])
  if (vals[at('energy')] == null) return null
  const portions = []
  for (const p of f.foodPortions ?? []) {
    if (!p.gramWeight) continue
    const unit = p.measureUnit?.name && p.measureUnit.name !== 'undetermined' ? p.measureUnit.name : ''
    const label = [p.amount ?? 1, unit, p.modifier ?? '', p.portionDescription && !unit && !p.modifier ? p.portionDescription : '']
      .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
    portions.push([label, r(p.gramWeight)])
  }
  while (vals.length && vals[vals.length - 1] == null) vals.pop()
  return [f.fdcId, f.description, src, vals, portions]
}

const sr = JSON.parse(readFileSync(srPath, 'utf8')).SRLegacyFoods
const fd = JSON.parse(readFileSync(fdPath, 'utf8')).FoundationFoods
const foods = [...fd.map(f => convert(f, 'F')), ...sr.map(f => convert(f, 'S'))].filter(Boolean)
writeFileSync(new URL('../public/data/usda.json', import.meta.url),
  JSON.stringify({ built: new Date().toISOString().slice(0, 10), nutrients: ids, foods }))
console.log(`${foods.length} foods (${fd.length} foundation, ${sr.length} sr legacy)`)
