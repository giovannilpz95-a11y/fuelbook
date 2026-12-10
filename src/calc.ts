import type { Nut } from './nutrients'

export const LB = 0.45359237
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra'
export const ACTIVITY: Record<Activity, [string, number]> = {
  sedentary: ['Sedentary', 1.2], light: ['Lightly Active', 1.375], moderate: ['Moderately Active', 1.5],
  very: ['Very Active', 1.725], extra: ['Extra Active', 1.9],
}

export interface Profile { sex?: 'male' | 'female'; age: number; weightLb: number; heightIn: number; bodyFat?: number }
export interface MacroCfg {
  mode: 'ratios' | 'fixed' | 'keto'
  ratios: { p: number; c: number; f: number }      // % of energy
  fixed: { p: number; c: number; f: number }       // grams
  keto: { c: number; p: number }                   // net carbs g, protein g
  proteinPerLb?: number                            // fixed/keto: if set, protein = this × body weight (lb)
}
export interface GoalCfg { goalLb: number; rateLb: number /* lb/week, 0 = maintain */; activity: Activity; bmr: 'mifflin' | 'katch'; tef: boolean; energyOverride?: number }

// Cronometer keeps height as whole centimetres: 6'0" = 182 cm, which is what gives its 2857 kcal BMR.
export const heightCm = (inches: number) => Math.floor(inches * 2.54)
export const bmi = (p: Profile) => (p.weightLb > 0 && p.heightIn > 0 ? (p.weightLb * LB) / (heightCm(p.heightIn) / 100) ** 2 : NaN)

/** True once age, sex, weight and height are all filled in. Until then targets use FALLBACK_KCAL. */
export const profileReady = (p: Profile) => !!(p.sex && p.age > 0 && p.weightLb > 0 && p.heightIn > 0)
export const FALLBACK_KCAL = 2000

export function bmr(p: Profile, formula: GoalCfg['bmr'] = 'mifflin'): number {
  const kg = p.weightLb * LB
  if (formula === 'katch' && p.bodyFat != null && kg > 0) return 370 + 21.6 * kg * (1 - p.bodyFat / 100)
  if (!profileReady(p)) return 0
  return 10 * kg + 6.25 * heightCm(p.heightIn) - 5 * p.age + (p.sex === 'male' ? 5 : -161)
}

/** BMR + adjusted baseline activity (+ TEF when on). */
export function expenditure(p: Profile, g: GoalCfg, consumedKcal = 0) {
  const b = bmr(p, g.bmr)
  const activity = b * (ACTIVITY[g.activity][1] - 1)
  const tef = g.tef ? consumedKcal * 0.1 : 0
  return { bmr: b, activity, tef, total: b + activity + tef }
}

/** Daily kcal change for a weekly weight change. Cronometer uses 7700 kcal/kg (≈3492.6 kcal/lb). */
export const dailyDelta = (rateLb: number) => (rateLb * LB * 7700) / 7

export function goalDirection(p: Profile, g: GoalCfg): -1 | 0 | 1 {
  if (!g.rateLb || !g.goalLb || !p.weightLb || Math.abs(p.weightLb - g.goalLb) < 0.05) return 0
  return g.goalLb < p.weightLb ? -1 : 1
}

export function energyTarget(p: Profile, g: GoalCfg): number {
  if (g.energyOverride) return g.energyOverride
  if (!profileReady(p)) return FALLBACK_KCAL
  const e = expenditure(p, { ...g, tef: false }).total
  return e + goalDirection(p, g) * dailyDelta(g.rateLb)
}

export function forecastDate(p: Profile, g: GoalCfg, from = new Date()): Date | null {
  if (!goalDirection(p, g)) return null
  const days = Math.round((Math.abs(p.weightLb - g.goalLb) / g.rateLb) * 7)
  const d = new Date(from); d.setDate(d.getDate() + days); return d
}

export function macroTargets(energy: number, m: MacroCfg, weightLb: number) {
  const protein = (g: number) => (m.proteinPerLb ? m.proteinPerLb * weightLb : g)
  if (m.mode === 'ratios') return { protein: (energy * m.ratios.p) / 100 / 4, netCarbs: (energy * m.ratios.c) / 100 / 4, fat: (energy * m.ratios.f) / 100 / 9 }
  if (m.mode === 'fixed') return { protein: protein(m.fixed.p), netCarbs: m.fixed.c, fat: m.fixed.f }
  const p = protein(m.keto.p)
  return { protein: p, netCarbs: m.keto.c, fat: Math.max(0, (energy - 4 * (p + m.keto.c)) / 9) }
}

export type Range = { min?: number; max?: number }

/** DRI (RDA/AI and UL) for age and sex. Amino acids follow the IOM mg/kg body-weight RDAs. */
export function dri(p: Profile): Record<string, Range> {
  const m = p.sex === 'male', a = p.age, kg = p.weightLb * LB
  const teen = a > 0 && a < 19, old = a >= 51, older = a >= 71
  const t: Record<string, Range> = {
    water: { min: m ? 3700 : 2700 }, caffeine: { max: 400 },
    b1: { min: m ? 1.2 : teen ? 1.0 : 1.1 }, b2: { min: m ? 1.3 : teen ? 1.0 : 1.1 },
    b3: { min: m ? 16 : 14, max: 35 }, b5: { min: 5 }, b6: { min: old ? (m ? 1.7 : 1.5) : teen && !m ? 1.2 : 1.3, max: 100 },
    b12: { min: 2.4 }, folate: { min: 400, max: 1000 }, vitA: { min: m ? 900 : 700, max: 3000 },
    vitC: { min: teen ? (m ? 75 : 65) : m ? 90 : 75, max: 2000 }, vitD: { min: older ? 20 : 15, max: 100 },
    vitE: { min: 15, max: 1000 }, vitK: { min: teen ? 75 : m ? 120 : 90 },
    calcium: { min: teen ? 1300 : older || (old && !m) ? 1200 : 1000, max: a >= 51 ? 2000 : 2500 },
    copper: { min: teen ? 0.89 : 0.9, max: 10 }, iron: { min: m ? (teen ? 11 : 8) : teen ? 15 : old ? 8 : 18, max: 45 },
    magnesium: { min: m ? (teen ? 410 : a < 31 ? 400 : 420) : teen ? 360 : a < 31 ? 310 : 320 },
    manganese: { min: m ? (teen ? 2.2 : 2.3) : teen ? 1.6 : 1.8, max: 11 },
    phosphorus: { min: teen ? 1250 : 700, max: older ? 3000 : 4000 },
    potassium: { min: m ? (teen ? 3000 : 3400) : teen ? 2300 : 2600 },
    selenium: { min: 55, max: 400 }, sodium: { min: 1500, max: 2300 }, zinc: { min: m ? 11 : teen ? 9 : 8, max: 40 },
    fiber: { min: m ? (old ? 30 : 38) : old ? 21 : teen ? 26 : 25 },
    ala: { min: m ? 1.6 : 1.1 }, la: { min: m ? (old ? 14 : teen ? 16 : 17) : old ? 11 : 12 },
    histidine: { min: (14 * kg) / 1000 }, isoleucine: { min: (19 * kg) / 1000 }, leucine: { min: (42 * kg) / 1000 },
    lysine: { min: (38 * kg) / 1000 }, methionine: { min: (19 * kg) / 1000 }, // Met + Cys
    phenylalanine: { min: (33 * kg) / 1000 }, // Phe + Tyr
    threonine: { min: (20 * kg) / 1000 }, tryptophan: { min: (5 * kg) / 1000 }, valine: { min: (24 * kg) / 1000 },
  }
  return t
}

export interface TargetSet { energy: number; protein: number; netCarbs: number; fat: number; ranges: Record<string, Range> }

export function allTargets(p: Profile, g: GoalCfg, m: MacroCfg, overrides: Record<string, Range> = {}): TargetSet {
  const energy = energyTarget(p, g)
  const mac = macroTargets(energy, m, p.weightLb)
  const ranges: Record<string, Range> = { ...dri(p), energy: { min: energy }, protein: { min: mac.protein }, netCarbs: { min: mac.netCarbs }, fat: { min: mac.fat } }
  for (const k in overrides) ranges[k] = { ...ranges[k], ...overrides[k] }
  return { energy, ...mac, ranges }
}

/** Average over every target with a minimum of min(consumed / target, 100%). */
export function nutritionScore(consumed: Nut, ranges: Record<string, Range>, only?: string[]): number {
  const keys = (only ?? Object.keys(ranges)).filter(k => (ranges[k]?.min ?? 0) > 0)
  if (!keys.length) return 0
  return keys.reduce((s, k) => s + Math.min((consumed[k] ?? 0) / ranges[k].min!, 1), 0) / keys.length
}
