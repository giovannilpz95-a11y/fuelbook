import { expect, test } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import type { FFChain } from './fftypes'
import { calcItem, comboOK, defaultItem } from './ff'

const dir = new URL('../public/data/fastfood/', import.meta.url)
for (const file of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  test(`fast food data: ${file}`, () => {
    const c: FFChain = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
    const src = new Set(c.sources.map(s => s.id))
    const ids = new Set<string>()
    const cats = new Set(c.categories.map(x => x.id))
    for (const it of c.items) {
      expect(ids.has(it.id), `duplicate ${it.id}`).toBe(false); ids.add(it.id)
      expect(cats.has(it.category), `${it.id} category`).toBe(true)
      for (const z of it.sizes) {
        expect(src.has(z.nSrc) && src.has(z.priceSrc), `${it.id}/${z.id} sources`).toBe(true)
        for (const k of ['cal', 'pro', 'fat', 'carb'] as const) expect(typeof z.n[k], `${it.id}/${z.id}.${k}`).toBe('number')
      }
      for (const g of it.groups ?? []) {
        if (g.required && g.max === 1) expect(g.options.filter(o => o.default).length, `${it.id}/${g.id} default`).toBe(1)
        for (const o of g.options) if (o.nSrc) expect(src.has(o.nSrc), `${it.id}/${o.id} nSrc`).toBe(true)
      }
    }
    for (const it of c.items) {
      if (!it.combo) continue
      for (const ch of [...it.combo.side.choices, ...it.combo.drink.choices]) {
        const t = c.items.find(i => i.id === ch.item)
        expect(t?.sizes.some(z => z.id === ch.size), `${it.id} combo -> ${ch.item}:${ch.size}`).toBe(true)
      }
      for (const z of it.sizes) if (comboOK(it, z.id)) expect(calcItem(c, defaultItem(c, it, z.id, true), {})!.price).toBeGreaterThan(0)
    }
  })
}
