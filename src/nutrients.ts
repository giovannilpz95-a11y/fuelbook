export type Group = 'General' | 'Vitamins' | 'Minerals' | 'Carbohydrates' | 'Lipids' | 'Protein'
export interface NDef { id: string; name: string; unit: string; group: Group; indent?: number; usda: string[] }

// usda = FoodData Central nutrient numbers, first match wins. Order here = report order.
export const NUTRIENTS: NDef[] = [
  { id: 'energy', name: 'Energy', unit: 'kcal', group: 'General', usda: ['208', '958', '957'] },
  { id: 'alcohol', name: 'Alcohol', unit: 'g', group: 'General', usda: ['221'] },
  { id: 'caffeine', name: 'Caffeine', unit: 'mg', group: 'General', usda: ['262'] },
  { id: 'water', name: 'Water', unit: 'g', group: 'General', usda: ['255'] },
  { id: 'b1', name: 'B1 (Thiamine)', unit: 'mg', group: 'Vitamins', usda: ['404'] },
  { id: 'b2', name: 'B2 (Riboflavin)', unit: 'mg', group: 'Vitamins', usda: ['405'] },
  { id: 'b3', name: 'B3 (Niacin)', unit: 'mg', group: 'Vitamins', usda: ['406'] },
  { id: 'b5', name: 'B5 (Pantothenic Acid)', unit: 'mg', group: 'Vitamins', usda: ['410'] },
  { id: 'b6', name: 'B6 (Pyridoxine)', unit: 'mg', group: 'Vitamins', usda: ['415'] },
  { id: 'b12', name: 'B12 (Cobalamin)', unit: 'µg', group: 'Vitamins', usda: ['418'] },
  { id: 'folate', name: 'Folate', unit: 'µg', group: 'Vitamins', usda: ['435', '417'] },
  { id: 'vitA', name: 'Vitamin A', unit: 'µg', group: 'Vitamins', usda: ['320'] },
  { id: 'vitC', name: 'Vitamin C', unit: 'mg', group: 'Vitamins', usda: ['401'] },
  { id: 'vitD', name: 'Vitamin D', unit: 'µg', group: 'Vitamins', usda: ['328'] },
  { id: 'vitE', name: 'Vitamin E', unit: 'mg', group: 'Vitamins', usda: ['323'] },
  { id: 'vitK', name: 'Vitamin K', unit: 'µg', group: 'Vitamins', usda: ['430'] },
  { id: 'calcium', name: 'Calcium', unit: 'mg', group: 'Minerals', usda: ['301'] },
  { id: 'copper', name: 'Copper', unit: 'mg', group: 'Minerals', usda: ['312'] },
  { id: 'iron', name: 'Iron', unit: 'mg', group: 'Minerals', usda: ['303'] },
  { id: 'magnesium', name: 'Magnesium', unit: 'mg', group: 'Minerals', usda: ['304'] },
  { id: 'manganese', name: 'Manganese', unit: 'mg', group: 'Minerals', usda: ['315'] },
  { id: 'phosphorus', name: 'Phosphorus', unit: 'mg', group: 'Minerals', usda: ['305'] },
  { id: 'potassium', name: 'Potassium', unit: 'mg', group: 'Minerals', usda: ['306'] },
  { id: 'selenium', name: 'Selenium', unit: 'µg', group: 'Minerals', usda: ['317'] },
  { id: 'sodium', name: 'Sodium', unit: 'mg', group: 'Minerals', usda: ['307'] },
  { id: 'zinc', name: 'Zinc', unit: 'mg', group: 'Minerals', usda: ['309'] },
  { id: 'carbs', name: 'Carbs (Total)', unit: 'g', group: 'Carbohydrates', usda: ['205', '205.2'] },
  { id: 'fiber', name: 'Fiber', unit: 'g', group: 'Carbohydrates', indent: 1, usda: ['291'] },
  { id: 'fiberIns', name: 'Fiber (Insoluble)', unit: 'g', group: 'Carbohydrates', indent: 2, usda: ['297'] },
  { id: 'fiberSol', name: 'Fiber (Soluble)', unit: 'g', group: 'Carbohydrates', indent: 2, usda: ['295'] },
  { id: 'netCarbs', name: 'Carbs (Net)', unit: 'g', group: 'Carbohydrates', indent: 1, usda: [] },
  { id: 'starch', name: 'Starch', unit: 'g', group: 'Carbohydrates', indent: 1, usda: ['209'] },
  { id: 'sugars', name: 'Sugars', unit: 'g', group: 'Carbohydrates', indent: 1, usda: ['269', '269.3'] },
  { id: 'addedSugars', name: 'Added Sugars', unit: 'g', group: 'Carbohydrates', indent: 1, usda: ['539'] },
  { id: 'fat', name: 'Fat', unit: 'g', group: 'Lipids', usda: ['204', '298'] },
  { id: 'mufa', name: 'Fat (Monounsaturated)', unit: 'g', group: 'Lipids', indent: 1, usda: ['645'] },
  { id: 'pufa', name: 'Fat (Polyunsaturated)', unit: 'g', group: 'Lipids', indent: 1, usda: ['646'] },
  { id: 'omega3', name: 'Omega-3', unit: 'g', group: 'Lipids', indent: 2, usda: [] },
  { id: 'ala', name: 'Omega-3 (ALA)', unit: 'g', group: 'Lipids', indent: 3, usda: ['851', '619'] },
  { id: 'dha', name: 'Omega-3 (DHA)', unit: 'g', group: 'Lipids', indent: 3, usda: ['621'] },
  { id: 'epa', name: 'Omega-3 (EPA)', unit: 'g', group: 'Lipids', indent: 3, usda: ['629'] },
  { id: 'omega6', name: 'Omega-6', unit: 'g', group: 'Lipids', indent: 2, usda: [] },
  { id: 'aa', name: 'Omega-6 (AA)', unit: 'g', group: 'Lipids', indent: 3, usda: ['855', '620'] },
  { id: 'la', name: 'Omega-6 (LA)', unit: 'g', group: 'Lipids', indent: 3, usda: ['675', '618'] },
  { id: 'sfa', name: 'Fat (Saturated)', unit: 'g', group: 'Lipids', indent: 1, usda: ['606'] },
  { id: 'trans', name: 'Fat (Trans)', unit: 'g', group: 'Lipids', indent: 1, usda: ['605'] },
  { id: 'cholesterol', name: 'Cholesterol', unit: 'mg', group: 'Lipids', usda: ['601'] },
  { id: 'protein', name: 'Protein', unit: 'g', group: 'Protein', usda: ['203'] },
  { id: 'cystine', name: 'Cystine', unit: 'g', group: 'Protein', indent: 1, usda: ['507'] },
  { id: 'histidine', name: 'Histidine', unit: 'g', group: 'Protein', indent: 1, usda: ['512'] },
  { id: 'isoleucine', name: 'Isoleucine', unit: 'g', group: 'Protein', indent: 1, usda: ['503'] },
  { id: 'leucine', name: 'Leucine', unit: 'g', group: 'Protein', indent: 1, usda: ['504'] },
  { id: 'lysine', name: 'Lysine', unit: 'g', group: 'Protein', indent: 1, usda: ['505'] },
  { id: 'methionine', name: 'Methionine', unit: 'g', group: 'Protein', indent: 1, usda: ['506'] },
  { id: 'phenylalanine', name: 'Phenylalanine', unit: 'g', group: 'Protein', indent: 1, usda: ['508'] },
  { id: 'threonine', name: 'Threonine', unit: 'g', group: 'Protein', indent: 1, usda: ['502'] },
  { id: 'tryptophan', name: 'Tryptophan', unit: 'g', group: 'Protein', indent: 1, usda: ['501'] },
  { id: 'tyrosine', name: 'Tyrosine', unit: 'g', group: 'Protein', indent: 1, usda: ['509'] },
  { id: 'valine', name: 'Valine', unit: 'g', group: 'Protein', indent: 1, usda: ['510'] },
]

export const NBY: Record<string, NDef> = Object.fromEntries(NUTRIENTS.map(n => [n.id, n]))
export const GROUPS: Group[] = ['General', 'Vitamins', 'Minerals', 'Carbohydrates', 'Lipids', 'Protein']
export type Nut = Record<string, number> // missing key = No Data

/** Fill derived nutrients (net carbs, omega totals) when their parts exist. */
export function derive(n: Nut): Nut {
  if (n.carbs != null && n.netCarbs == null) n.netCarbs = Math.max(0, n.carbs - (n.fiber ?? 0))
  if (n.omega3 == null && (n.ala != null || n.dha != null || n.epa != null)) n.omega3 = (n.ala ?? 0) + (n.dha ?? 0) + (n.epa ?? 0)
  if (n.omega6 == null && (n.la != null || n.aa != null)) n.omega6 = (n.la ?? 0) + (n.aa ?? 0)
  return n
}

export function scale(n: Nut, f: number): Nut {
  const o: Nut = {}
  for (const k in n) o[k] = n[k] * f
  return o
}

/** Sum keeps "No Data" semantics: a key appears only if some input has it. */
export function sum(list: Nut[]): Nut {
  const o: Nut = {}
  for (const n of list) for (const k in n) o[k] = (o[k] ?? 0) + n[k]
  return o
}

export function fmt(v: number | undefined, unit = ''): string {
  if (v == null || isNaN(v)) return 'No Data'
  const a = Math.abs(v)
  const s = a === 0 ? '0' : a >= 10000 ? v.toFixed(0) : a >= 1 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(2).replace(/0$/, '')
  return unit ? `${s} ${unit}` : s
}

/** "2 × 1 cup, chopped" when the serving label already has its own number, else "2 oz". */
export const amt = (amount: number | undefined, unit = '') => (/^\d/.test(unit) ? (amount === 1 ? unit : `${fmt(amount)} × ${unit}`) : `${fmt(amount)} ${unit}`)
