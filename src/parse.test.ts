import { expect, test } from 'vitest'
import { parseLine } from './parse'

test('recipe lines', () => {
  expect(parseLine('1 1/2 cups rolled oats, dry')).toEqual({ qty: 1.5, unit: 'cup', food: 'rolled oats' })
  expect(parseLine('2 tbsp peanut butter')).toEqual({ qty: 2, unit: 'tbsp', food: 'peanut butter' })
  expect(parseLine('1 lb ground beef')).toEqual({ qty: 16, unit: 'oz', food: 'ground beef' })
  expect(parseLine('3 large eggs')).toEqual({ qty: 3, unit: 'large', food: 'eggs' })
  expect(parseLine('½ cup milk')).toEqual({ qty: 0.5, unit: 'cup', food: 'milk' })
  expect(parseLine('2 cloves garlic, minced')).toEqual({ qty: 2, unit: 'clove', food: 'garlic' })
  expect(parseLine('banana')).toEqual({ qty: 1, unit: undefined, food: 'banana' })
  expect(parseLine('200 g chicken breast (raw)')).toEqual({ qty: 200, unit: 'g', food: 'chicken breast' })
})
