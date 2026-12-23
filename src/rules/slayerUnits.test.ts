import { expect, it } from 'vitest'
import { getArmy } from '../data/armies'
import type { RosterEntry } from '../data/types'
import { validateRoster } from './validate'

const slayers = (size: number): RosterEntry => ({ id: `s${size}`, unitId: 'dw-slayers', size, optionIds: [], magicItemIds: [] })
const paladins = (count: number): RosterEntry[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, unitId: 'dw-giant-slayer', size: 1, optionIds: [], magicItemIds: [] }))
const tooSmall = (...entries: RosterEntry[]) =>
  validateRoster({ id: 'r', name: 'r', armyId: 'dwarfs', pointsLimit: 0, entries }, getArmy('dwarfs')!).filter((v) => v.rule === 'min-size').length

// Enanos p.79: a unit of Slayers may include any number of Slayer Paladins.
it('Slayer Paladins count towards the size of the unit they join, once each', () => {
  expect(tooSmall(slayers(3), ...paladins(1))).toBe(1)
  expect(tooSmall(slayers(3), ...paladins(2))).toBe(0)
  expect(tooSmall(slayers(3), slayers(4), ...paladins(2))).toBe(2)
  expect(tooSmall(slayers(3), slayers(4), ...paladins(3))).toBe(0)
})
