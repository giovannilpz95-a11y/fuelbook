// Parse one pasted recipe line ("1 1/2 cups rolled oats, dry") into quantity, unit and food words.
const FRAC: Record<string, number> = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875 }
const UNITS: [RegExp, string, number][] = [
  [/^(cups?|c)$/, 'cup', 1], [/^(tablespoons?|tbsps?|tbs|tb|T)$/, 'tbsp', 1], [/^(teaspoons?|tsps?|t)$/, 'tsp', 1],
  [/^(ounces?|oz)$/, 'oz', 1], [/^(pounds?|lbs?)$/, 'oz', 16], [/^(grams?|g|gr)$/, 'g', 1], [/^(kilograms?|kgs?)$/, 'g', 1000],
  [/^(milliliters?|millilitres?|ml)$/, 'ml', 1], [/^(liters?|litres?|l)$/, 'ml', 1000],
  [/^(large|medium|small|slices?|cloves?|pieces?|cans?|sticks?|stalks?|leaves|leaf|eggs?)$/, '', 1],
]

export interface Parsed { qty: number; unit?: string; food: string }

export function parseLine(line: string): Parsed {
  let s = line.replace(/\(.*?\)/g, ' ').replace(/^[-*•\d]+[.)]\s+(?=\d)/, '').trim()
  for (const k in FRAC) s = s.replace(new RegExp(`(\\d)?\\s*${k}`, 'g'), (_, d) => ` ${(d ? +d : 0) + FRAC[k]}`)
  let qty = 1
  const m = s.match(/^\s*(\d+(?:\.\d+)?)(?:\s+(\d+)\/(\d+)|\/(\d+))?(?:\s*-\s*\d+(?:\.\d+)?)?\s*/)
  if (m) {
    qty = m[4] ? +m[1] / +m[4] : +m[1] + (m[2] ? +m[2] / +m[3] : 0)
    s = s.slice(m[0].length)
  }
  let unit: string | undefined
  if (/^fl\.?\s*oz\.?\b/i.test(s)) { unit = 'ml'; qty *= 29.5735; s = s.replace(/^fl\.?\s*oz\.?\s*/i, '') }
  else {
    const w = s.match(/^([A-Za-z]+)\.?\s+/)
    if (w) for (const [re, u, mult] of UNITS) if (re.test(w[1]) || re.test(w[1].toLowerCase())) {
      unit = u || w[1].toLowerCase().replace(/s$/, '').replace(/^leave$/, 'leaf'); qty *= mult
      if (u) s = s.slice(w[0].length)
      else if (!/^(eggs?)$/i.test(w[1])) s = s.slice(w[0].length)
      break
    }
  }
  const food = s.replace(/^of\s+/i, '').split(',')[0].replace(/\b(chopped|diced|minced|sliced|fresh|to taste|optional|divided|softened|melted)\b/gi, '').replace(/\s+/g, ' ').trim()
  return { qty, unit, food }
}
