import { describe, it, expect } from 'vitest'
import {
  isValidMagicStandard,
  eligibleMagicStandards,
  companionMountProfile,
  partitionOptions,
  hasAnyOptions,
  filterMagicItems,
  magicStandardNeedsBearer,
  resolveStatNotes,
  shownProfiles,
  signedPoints,
  statCell,
} from './entryView'
import { mountOptionCost } from './points'
import type { Army, MagicItem, MountOption, RosterEntry, UnitProfile } from '../data/types'

const banner = (id: string, special = false): MagicItem => ({
  id,
  name: id,
  points: 25,
  category: 'banner',
  special: special || undefined,
})

const sword: MagicItem = { id: 'sword', name: 'Sword', points: 10, category: 'weapon' }

const baseUnit: UnitProfile = {
  id: 'u',
  name: 'Unit',
  role: 'regiment',
  pointsPerModel: 10,
  minSize: 5,
  statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
}

const army = {
  magicItems: [banner('b1'), banner('b-special', true), sword],
} as unknown as Army

// OLD-43 — `statCell` is the single statement of "a book token REPLACES the
// numeric value", shared by the editor's stat strip and the plaintext export.
describe('statCell', () => {
  const line = { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 }

  it('prints the number when the column has one and no note', () => {
    expect(statCell('A', line, 'en')).toBe('1')
    expect(statCell('M', line, 'en', {})).toBe('4')
  })

  it('prints "–" for a column the book leaves blank', () => {
    expect(statCell('A', { T: 7, W: 3 }, 'en')).toBe('–')
  })

  it('lets a note WIN over a number that is still present', () => {
    // Data should never hold both, but the precedence is what the renderers
    // depend on: nothing may show an invented number where a token was read.
    expect(statCell('A', line, 'en', { A: '1D6' })).toBe('1D6')
    expect(statCell('M', line, 'en', { M: '5D6cm' })).toBe('5D6cm')
  })

  it('works for ANY of the nine columns, not just Attacks', () => {
    expect(statCell('WS', {}, 'en', { WS: 'Especial' })).toBe('Especial')
    expect(statCell('Ld', {}, 'en', { Ld: '–' })).toBe('–')
  })
})

// OLD-46 — the data stores Movement in inches, but the Spanish army books print
// it in centimetres, so the Spanish stat strip converts the M column back.
describe('statCell — Movement in centimetres in Spanish (OLD-46)', () => {
  const line = { M: 4, WS: 3, BS: 3, S: 4, T: 3, W: 1, I: 3, A: 1, Ld: 7 }

  it('prints M in inches in English and in centimetres in Spanish', () => {
    expect(statCell('M', line, 'en')).toBe('4')
    expect(statCell('M', line, 'es')).toBe('10')
  })

  // The cm the Spanish books actually print for each inch value the data holds
  // (294 profiles cross-checked against the transcriptions). Not ×2.5 rounded
  // one way: 3" is printed 8 and 7" is 18 (up), 5" is 12 and 9" is 22 (down).
  it.each([
    [0, '0'], [2, '5'], [3, '8'], [4, '10'], [5, '12'], [6, '15'],
    [7, '18'], [8, '20'], [9, '22'], [10, '25'], [12, '30'], [24, '60'],
  ])('prints %i" as the %s cm the Spanish books print', (inches, cm) => {
    expect(statCell('M', { M: inches }, 'es')).toBe(cm)
  })

  it('converts ONLY the Movement column', () => {
    expect(statCell('S', line, 'es')).toBe('4')
    expect(statCell('Ld', line, 'es')).toBe('7')
  })

  it('leaves a Movement note exactly as the book prints it, unit included', () => {
    expect(statCell('M', line, 'es', { M: '2D6"' })).toBe('2D6"')
    expect(statCell('M', line, 'es', { M: '5D6cm' })).toBe('5D6cm')
  })

  it('prints "–" for a blank Movement column in Spanish too', () => {
    expect(statCell('M', { T: 7, W: 3 }, 'es')).toBe('–')
  })

  it('never invents a centimetre value: an unmapped inch value keeps its unit', () => {
    expect(statCell('M', { M: 11 }, 'es')).toBe('11"')
  })
})

describe('resolveStatNotes', () => {
  const src = {
    statNotes: { M: '2D6"', WS: 'Sp', A: 'D6' },
    statNotesEs: { WS: 'Esp' },
  }

  it('returns the English notes untouched in English', () => {
    expect(resolveStatNotes(src, 'en')).toEqual({ M: '2D6"', WS: 'Sp', A: 'D6' })
  })

  it('overrides ONLY the columns statNotesEs names', () => {
    // The dice columns are language-neutral and must survive the merge.
    expect(resolveStatNotes(src, 'es')).toEqual({ M: '2D6"', WS: 'Esp', A: 'D6' })
  })

  it('falls back to the English notes when there is no Spanish override', () => {
    const noEs = { statNotes: { A: '1D6' } }
    expect(resolveStatNotes(noEs, 'es')).toEqual({ A: '1D6' })
  })

  it('yields an empty map for a source with no notes at all', () => {
    expect(resolveStatNotes({}, 'en')).toEqual({})
    expect(resolveStatNotes({}, 'es')).toEqual({})
  })
})

describe('magic standard eligibility', () => {
  it('accepts only non-special banners', () => {
    expect(isValidMagicStandard(banner('b'))).toBe(true)
    expect(isValidMagicStandard(banner('b', true))).toBe(false)
    expect(isValidMagicStandard(sword)).toBe(false)
  })

  it('offers the valid banners to a unit allowed a magic standard, none otherwise', () => {
    const allowed = { ...baseUnit, magicStandard: true }
    expect(eligibleMagicStandards(allowed, army).map((i) => i.id)).toEqual(['b1'])
    expect(eligibleMagicStandards(baseUnit, army)).toEqual([])
  })

  // A regiment or chariot unit has a standard bearer to buy (and pay double a
  // model for); a Stegadon's howdah or a Halfling farm machine does not, and
  // must not be asked for one it can never buy.
  it('requires a standard bearer only from units that are offered one', () => {
    const bearer = { id: 'standard', name: 'Standard Bearer', pointsPerModel: 0, timesModelCost: 2, flat: true }
    expect(magicStandardNeedsBearer({ ...baseUnit, options: [bearer] })).toBe(true)
    expect(magicStandardNeedsBearer({ ...baseUnit, options: [] })).toBe(false)
    expect(magicStandardNeedsBearer(baseUnit)).toBe(false)
  })
})

describe('companionMountProfile', () => {
  const steed: MountOption = {
    id: 'steed',
    name: 'Steed',
    points: 3,
    statLine: { M: 8, WS: 3, S: 3, T: 3, I: 3, A: 1 },
  }
  const chariot: MountOption = { id: 'chariot', name: 'Chariot', points: 65 }

  it('prefers the regiment fixed steed', () => {
    const fixed = { name: 'Warhorse', statLine: steed.statLine! }
    expect(companionMountProfile({ ...baseUnit, mount: fixed }, steed)).toBe(fixed)
  })

  it('maps a chosen mount with a statLine to a profile row', () => {
    const p = companionMountProfile(baseUnit, steed)
    expect(p?.name).toBe('Steed')
    expect(p?.statLine).toBe(steed.statLine)
  })

  it('yields nothing for a chariot mount (profiles render separately) or no mount', () => {
    expect(companionMountProfile(baseUnit, chariot)).toBeUndefined()
    expect(companionMountProfile(baseUnit, undefined)).toBeUndefined()
  })
})

describe('mountOptionCost', () => {
  const chariot: MountOption = {
    id: 'chariot',
    name: 'Chariot',
    points: 65,
    baseCrew: 2,
    options: [
      { id: 'crew3', name: 'Extra crewman', pointsPerModel: 9, addsCrewman: true },
      { id: 'crew-shields', name: 'Crew shields', pointsPerModel: 1, perCrewman: true },
      { id: 'scythes', name: 'Scythed wheels', pointsPerModel: 15 },
    ],
  }
  const shields = chariot.options![1]
  const scythes = chariot.options![2]

  it('multiplies perCrewman options by the current crew count', () => {
    expect(mountOptionCost(chariot, shields, ['crew-shields'])).toBe(2)
    expect(mountOptionCost(chariot, shields, ['crew-shields', 'crew3'])).toBe(3)
  })

  it('charges other mount options flat', () => {
    expect(mountOptionCost(chariot, scythes, ['scythes', 'crew3'])).toBe(15)
  })
})

describe('partitionOptions', () => {
  const unit: UnitProfile = {
    id: 'u', name: 'U', role: 'character', pointsPerModel: 50, isCharacter: true,
    options: [
      { id: 'wizard-l2', name: 'Wizard Level 2', pointsPerModel: 35 },
      { id: 'shield', name: 'Shield', pointsPerModel: 2 },
      { id: 'wizard-l3', name: 'Wizard Level 3', pointsPerModel: 70 },
    ],
  }

  it('splits wizard-level upgrades (radio) from toggle options (checkbox)', () => {
    const { levelOptions, toggleOptions } = partitionOptions(unit)
    expect(levelOptions.map((o) => o.id)).toEqual(['wizard-l2', 'wizard-l3'])
    expect(toggleOptions.map((o) => o.id)).toEqual(['shield'])
  })

  it('yields empty partitions for a unit with no options', () => {
    const { levelOptions, toggleOptions, countedOptions } = partitionOptions({ ...unit, options: undefined })
    expect(levelOptions).toEqual([])
    expect(toggleOptions).toEqual([])
    expect(countedOptions).toEqual([])
  })

  it('puts counted options (bought N times) in their own list, never among the toggles (OLD-63)', () => {
    const hunter: UnitProfile = {
      ...unit,
      options: [...unit.options!, { id: 'hounds', name: 'Hounds', pointsPerModel: 5, counted: true }],
    }
    const { levelOptions, toggleOptions, countedOptions } = partitionOptions(hunter)
    expect(levelOptions.map((o) => o.id)).toEqual(['wizard-l2', 'wizard-l3'])
    expect(toggleOptions.map((o) => o.id)).toEqual(['shield'])
    expect(countedOptions.map((o) => o.id)).toEqual(['hounds'])
  })
})

describe('hasAnyOptions', () => {
  const bare: UnitProfile = { id: 'u', name: 'U', role: 'regiment', pointsPerModel: 5 }

  it('is false for a plain regiment with nothing configurable', () => {
    expect(hasAnyOptions(bare)).toBe(false)
  })

  it('is true for options, mounts, characters, lores or a magic standard', () => {
    expect(hasAnyOptions({ ...bare, options: [{ id: 'o', name: 'O', pointsPerModel: 1 }] })).toBe(true)
    expect(hasAnyOptions({ ...bare, mounts: [{ id: 'm', name: 'M', points: 10 }] })).toBe(true)
    expect(hasAnyOptions({ ...bare, isCharacter: true })).toBe(true)
    expect(hasAnyOptions({ ...bare, lores: ['battle'] })).toBe(true)
    expect(hasAnyOptions({ ...bare, magicStandard: true })).toBe(true)
  })
})

describe('filterMagicItems', () => {
  const items: MagicItem[] = [
    { id: 'a', name: 'Sword of Might', nameEs: 'Espada de Poder', category: 'weapon', points: 25 },
    { id: 'b', name: 'Black Amulet', category: 'talisman', points: 90 },
  ]

  it('matches on either language, case-insensitively', () => {
    expect(filterMagicItems(items, 'espada', '').map((i) => i.id)).toEqual(['a'])
    expect(filterMagicItems(items, 'AMULET', '').map((i) => i.id)).toEqual(['b'])
  })

  it('applies the points ceiling; blank means no cap', () => {
    expect(filterMagicItems(items, '', '50').map((i) => i.id)).toEqual(['a'])
    expect(filterMagicItems(items, '', '').map((i) => i.id)).toEqual(['a', 'b'])
  })

  it('caps on the price the unit pays when one is given', () => {
    expect(filterMagicItems(items, '', '50', (i) => i.points / 2).map((i) => i.id)).toEqual(['a', 'b'])
  })
})

// OLD-63: an option price with its sign. Sturmjarl's item-card prices are worth
// -5 (Norsca PDF 32 and 35), which "(+-5)" would misprint.
describe('signedPoints', () => {
  it('prints a plus before a positive or zero price and keeps a minus', () => {
    expect(signedPoints(5)).toBe('+5')
    expect(signedPoints(-5)).toBe('-5')
    expect(signedPoints(0.5)).toBe('+0.5')
    expect(signedPoints(0)).toBe('+0')
  })
})

// OLD-71: the extra profiles an entry shows. The unit's own rows always; an
// option's rows (Orion's hounds, the Throne bearers) only while it is bought.
describe('shownProfiles', () => {
  const hound = { name: 'Hound', statLine: { M: 5 } }
  const bearers = { name: 'Bearers', statLine: { M: 3 } }
  const henchman = { name: 'Henchman', statLine: { M: 4 } }
  const lord: UnitProfile = {
    id: 'l', name: 'Lord', role: 'character', pointsPerModel: 100, isCharacter: true,
    profiles: [henchman],
    options: [
      { id: 'hounds', name: 'Hounds', pointsPerModel: 5, counted: true, profiles: [hound] },
      { id: 'throne', name: 'Throne', pointsPerModel: 140, flat: true, profiles: [bearers] },
      { id: 'shield', name: 'Shield', pointsPerModel: 1 },
    ],
  }
  const e = (over: Partial<RosterEntry> = {}): RosterEntry => ({ id: 'e', unitId: 'l', size: 1, optionIds: [], magicItemIds: [], ...over })

  it("is the unit's own profiles when no option with profiles is bought", () => {
    expect(shownProfiles(lord, e({ optionIds: ['shield'] }))).toEqual([henchman])
  })

  it('adds a ticked option\'s profiles, and a counted option\'s from a count of one', () => {
    expect(shownProfiles(lord, e({ optionIds: ['throne'] }))).toEqual([henchman, bearers])
    expect(shownProfiles(lord, e({ optionCounts: { hounds: 1 } }))).toEqual([henchman, hound])
    expect(shownProfiles(lord, e({ optionCounts: { hounds: 0 } }))).toEqual([henchman])
  })

  it('ignores a stale option id the unit does not offer, and a unit with no profiles at all', () => {
    expect(shownProfiles(lord, e({ optionIds: ['gone'] }))).toEqual([henchman])
    expect(shownProfiles(baseUnit, e())).toEqual([])
  })
})
