import { describe, it, expect } from 'vitest'
import { effectiveMax } from './availability'
import type { RosterEntry, UnitProfile } from '../data/types'

const harpies: UnitProfile = { id: 'harpies', name: 'Harpies', role: 'monster', pointsPerModel: 15, max: 1, maxLiftedByGeneral: ['beastlord'] }
const entry = (unitId: string, isGeneral = false): RosterEntry => ({ id: unitId, unitId, size: 1, optionIds: [], magicItemIds: [], isGeneral })

describe('effectiveMax', () => {
  it('is undefined for a unit with no max', () => {
    expect(effectiveMax({ ...harpies, max: undefined, maxLiftedByGeneral: undefined }, [])).toBeUndefined()
  })

  it('is the unit max when no lifting character is the General', () => {
    expect(effectiveMax(harpies, [])).toBe(1)
    expect(effectiveMax(harpies, [entry('lord', true), entry('beastlord')])).toBe(1)
  })

  it('is undefined while a lifting character is the General', () => {
    expect(effectiveMax(harpies, [entry('beastlord', true)])).toBeUndefined()
  })
})
