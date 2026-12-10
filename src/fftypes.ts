// Shape of public/data/fastfood/<chain>.json. Nutrition values are for the item as served by default.
export interface FFN {
  cal: number; pro: number; fat: number; carb: number
  sat?: number; trans?: number; chol?: number /* mg */; sod?: number /* mg */
  fib?: number; sug?: number; add?: number
}

export interface FFSource { id: string; name: string; url: string; accessed: string; type: 'nutrition' | 'price' | 'estimate' | 'image'; note?: string }

export interface FFOption {
  id: string
  name: string
  default?: boolean
  price?: number          // price change vs the default build
  n?: Partial<FFN>        // nutrition change vs the default build (per unit when maxQty > 1)
  nSrc?: string           // source id; 'est' when estimated from USDA
  maxQty?: number         // > 1 shows a +/- stepper (sauces, add-ons)
}

export interface FFGroup {
  id: string
  name: string
  required: boolean
  min: number
  max: number
  options: FFOption[]
}

export interface FFSize { id: string; name: string; price: number; priceSrc: string; n: FFN; nSrc: string; grams?: number }

export interface FFComboChoice { item: string; size: string; upcharge: number }
export interface FFCombo {
  name?: string
  price: number           // combo price for each entree size id with default side + drink
  sizePrices?: Record<string, number>
  priceSrc: string
  side: { default: string; choices: FFComboChoice[] }   // default = index key "item:size"
  drink: { default: string; choices: FFComboChoice[] }
}

export interface FFItem {
  id: string
  name: string
  category: string        // category id
  type: 'entree' | 'side' | 'drink' | 'sauce' | 'dessert' | 'breakfast' | 'other'
  sizes: FFSize[]
  groups?: FFGroup[]
  combo?: FFCombo
  note?: string
  img?: string            // photo URL on the chain's own server (loaded, never copied)
  deal?: boolean          // value deal / bundle: fixed price, each slot is a pick-one group; ranks with meals
}

export interface FFChain {
  id: string
  name: string
  updated: string
  priceArea: string
  sources: FFSource[]
  categories: { id: string; name: string }[]
  items: FFItem[]
}
