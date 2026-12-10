import { expect, test } from 'vitest'
import { bmr, expenditure, energyTarget, macroTargets, forecastDate, nutritionScore, type Profile, type GoalCfg, type MacroCfg } from './calc'

// The owner's real numbers, checked against the Cronometer screenshots (Dec 9, 2026).
const p: Profile = { sex: 'male', age: 20, weightLb: 400, heightIn: 72 }
const g: GoalCfg = { goalLb: 250, rateLb: 2, activity: 'moderate', bmr: 'mifflin', tef: false }
const m: MacroCfg = { mode: 'ratios', ratios: { p: 25, c: 45, f: 30 }, fixed: { p: 0, c: 0, f: 0 }, keto: { c: 25, p: 150 } }

test('Cronometer test case', () => {
  expect(Math.round(bmr(p))).toBe(2857)
  const e = expenditure(p, g)
  expect(Math.round(e.total)).toBe(4285)
  expect(Math.round(e.activity)).toBe(1428)
  const t = energyTarget(p, g)
  expect(t.toFixed(1)).toBe('3287.4')
  const mac = macroTargets(t, m, p.weightLb)
  expect(mac.protein.toFixed(1)).toBe('205.5')
  expect(mac.netCarbs.toFixed(1)).toBe('369.8')
  expect(mac.fat.toFixed(1)).toBe('109.6')
  const f = forecastDate(p, g, new Date(2026, 11, 9))!
  expect([f.getFullYear(), f.getMonth()]).toEqual([2028, 4]) // May 2028
})

test('keto fat fills the rest; score caps at 100%', () => {
  const k = macroTargets(2000, { ...m, mode: 'keto', keto: { c: 25, p: 150 } }, 200)
  expect(k.fat).toBeCloseTo((2000 - 4 * 175) / 9)
  expect(nutritionScore({ a: 50, b: 500 }, { a: { min: 100 }, b: { min: 100 } })).toBeCloseTo(0.75)
})
