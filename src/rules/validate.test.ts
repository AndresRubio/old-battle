import { describe, it, expect } from 'vitest'
import { validateRoster } from './validate'
import { isMagicItemAllowed, magicItemAllowance, MAGIC_ITEM_ALLOWANCE, usedMagicItemSlots } from './magicItems'
import { carriedMagicItems } from './points'
import {
  STANDARD_5E_COMPOSITION,
  type Army,
  type Roster,
  type RosterEntry,
  type UnitProfile,
} from '../data/types'
import { getArmy } from '../data/armies'

// ---- Fixture army -------------------------------------------------------
const army: Army = {
  id: 'test',
  name: 'Test Army',
  composition: STANDARD_5E_COMPOSITION,
  magicItems: [
    { id: 'sword', name: 'Magic Sword', category: 'weapon', points: 25 },
    { id: 'sword2', name: 'Other Sword', category: 'weapon', points: 20 },
    { id: 'armour', name: 'Magic Armour', category: 'armour', points: 25 },
    { id: 'talisman', name: 'Lucky Charm', category: 'talisman', points: 15 },
    { id: 'banner', name: 'War Banner', category: 'banner', points: 25 },
    { id: 'bigbanner', name: 'Great Banner', category: 'banner', points: 75 },
  ],
  units: [
    {
      id: 'lord',
      name: 'General',
      role: 'character',
      pointsPerModel: 100,
      isCharacter: true,
      characterRank: 'lord', // 3 magic items
      canBeGeneral: true,
    },
    {
      id: 'hero',
      name: 'Captain',
      role: 'character',
      pointsPerModel: 50,
      isCharacter: true,
      characterRank: 'hero', // 2 magic items
      canBeGeneral: true,
    },
    {
      id: 'warriors',
      name: 'Warriors',
      role: 'regiment',
      pointsPerModel: 5,
      minSize: 10,
      maxSize: 30,
      options: [{ id: 'shield', name: 'Shield', pointsPerModel: 1 }],
    },
    {
      id: 'guard',
      name: 'Guard',
      role: 'regiment',
      pointsPerModel: 8,
      minSize: 5,
      options: [{ id: 'standard', name: 'Standard Bearer', pointsPerModel: 10, flat: true }],
      magicStandard: true, // the army list allows this unit a magic standard
    },
    {
      id: 'cannon',
      name: 'Cannon',
      role: 'warmachine',
      pointsPerModel: 100,
      max: 1, // 0-1
    },
    {
      id: 'giant',
      name: 'Giant',
      role: 'monster',
      pointsPerModel: 200,
    },
    {
      id: 'chariot',
      name: 'War Chariot',
      role: 'chariot',
      pointsPerModel: 90,
      magicStandard: true, // Magia p.42: some war chariots may carry one
    },
  ],
}

function roster(pointsLimit: number, entries: RosterEntry[]): Roster {
  return { id: 'r', name: 'List', armyId: 'test', pointsLimit, entries }
}

function entry(over: Partial<RosterEntry> & { unitId: string }): RosterEntry {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    size: 1,
    optionIds: [],
    magicItemIds: [],
    ...over,
  }
}

const rules = (vs: ReturnType<typeof validateRoster>) => vs.map((v) => v.rule)

// ---- Tests --------------------------------------------------------------
describe('validateRoster — points limit', () => {
  it('errors when total points exceed the limit', () => {
    const r = roster(100, [entry({ unitId: 'warriors', size: 30 })]) // 150 pts
    const v = validateRoster(r, army)
    expect(rules(v)).toContain('points-over')
    expect(v.find((x) => x.rule === 'points-over')!.severity).toBe('error')
  })

  it('does not error when within the limit', () => {
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 20 }), // 100 pts -> regiments ok (>=25%? no, but separate test)
    ])
    const v = validateRoster(r, army)
    expect(rules(v)).not.toContain('points-over')
  })
})

describe('validateRoster — general', () => {
  it('errors when no general is selected', () => {
    const r = roster(1000, [entry({ unitId: 'warriors', size: 20 })])
    expect(rules(validateRoster(r, army))).toContain('no-general')
  })

  it('errors when more than one general is selected', () => {
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'hero', isGeneral: true }),
    ])
    expect(rules(validateRoster(r, army))).toContain('multiple-generals')
  })

  it('passes with exactly one valid general', () => {
    const r = roster(1000, [entry({ unitId: 'lord', isGeneral: true })])
    const rs = rules(validateRoster(r, army))
    expect(rs).not.toContain('no-general')
    expect(rs).not.toContain('multiple-generals')
  })

  it('errors when a non-character is made the General', () => {
    const r = roster(1000, [entry({ unitId: 'warriors', size: 20, isGeneral: true })])
    expect(rules(validateRoster(r, army))).toContain('invalid-general')
  })
})

describe('validateRoster — character percentage', () => {
  it('warns when characters exceed 50% of the points limit', () => {
    // 1000 pt limit, two lords = 200... not enough. Use limit 300, lord 100 + hero 50 = 150 = 50% exactly ok.
    // Push over: limit 300, lord(100)+lord(100)=200 (66%) general one of them.
    const r = roster(300, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'lord' }),
    ])
    expect(rules(validateRoster(r, army))).toContain('characters-over')
  })

  it('does not warn at exactly 50%', () => {
    const r = roster(200, [entry({ unitId: 'lord', isGeneral: true })]) // 100 = 50%
    expect(rules(validateRoster(r, army))).not.toContain('characters-over')
  })
})

describe('validateRoster — minimum regiments', () => {
  it('warns when regiments are below 25% of the limit', () => {
    // limit 1000, only a lord (100 chars) + 1 cannon -> 0 regiments
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'cannon' }),
    ])
    expect(rules(validateRoster(r, army))).toContain('regiments-min')
  })

  it('does not warn when regiments meet 25%', () => {
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 30 }), // 150... need >=250
      entry({ unitId: 'warriors', size: 30 }),
    ]) // 300 regiment pts >= 250
    expect(rules(validateRoster(r, army))).not.toContain('regiments-min')
  })
})

describe('validateRoster — separate war-machine and monster caps', () => {
  it('warns when war machines (incl. chariots) exceed 25% of the limit', () => {
    // limit 1000: cannon(100) + chariot x2(180) = 280 in the war-machine bucket > 250
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 30 }),
      entry({ unitId: 'cannon' }),
      entry({ unitId: 'chariot' }),
      entry({ unitId: 'chariot' }),
    ])
    const got = rules(validateRoster(r, army))
    expect(got).toContain('warmachines-over')
    expect(got).not.toContain('monsters-over')
  })

  it('warns when monsters exceed 25% of the limit', () => {
    // limit 1000: giant x2 = 400 monster pts > 250
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 30 }),
      entry({ unitId: 'giant' }),
      entry({ unitId: 'giant' }),
    ])
    const got = rules(validateRoster(r, army))
    expect(got).toContain('monsters-over')
    expect(got).not.toContain('warmachines-over')
  })

  it('does NOT warn when machines and monsters are each under 25%, even if combined over', () => {
    // cannon(100)=10% and giant(200)=20%: combined 30% but each under its own 25% cap
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 30 }),
      entry({ unitId: 'cannon' }),
      entry({ unitId: 'giant' }),
    ])
    const got = rules(validateRoster(r, army))
    expect(got).not.toContain('warmachines-over')
    expect(got).not.toContain('monsters-over')
  })
})

describe('validateRoster — unit availability (0-X) and size', () => {
  it('warns when a 0-1 unit appears more than once', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'cannon' }),
      entry({ unitId: 'cannon' }),
    ])
    expect(rules(validateRoster(r, army))).toContain('unit-max')
  })

  it('lifts the 0-X cap only while one of maxLiftedByGeneral is the General', () => {
    const lifting: Army = {
      ...army,
      units: army.units.map((u) => (u.id === 'cannon' ? { ...u, maxLiftedByGeneral: ['hero'] } : u)),
    }
    const cannons = [entry({ unitId: 'cannon' }), entry({ unitId: 'cannon' })]
    const heroLeads = roster(2000, [entry({ unitId: 'hero', isGeneral: true }), ...cannons])
    const lordLeads = roster(2000, [entry({ unitId: 'lord', isGeneral: true }), entry({ unitId: 'hero' }), ...cannons])
    expect(rules(validateRoster(heroLeads, lifting))).not.toContain('unit-max')
    expect(rules(validateRoster(lordLeads, lifting))).toContain('unit-max')
  })

  it('warns when a regiment is below its minimum size', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 5 }), // min 10
    ])
    expect(rules(validateRoster(r, army))).toContain('min-size')
  })

  it('warns when a unit exceeds its maximum size', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 40 }), // max 30
    ])
    expect(rules(validateRoster(r, army))).toContain('max-size')
  })
})

describe('validateRoster — magic items', () => {
  it('warns when a character carries more items than its rank allows', () => {
    // hero allows 2; give 3
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'hero', magicItemIds: ['sword', 'armour', 'talisman'] }),
    ])
    expect(rules(validateRoster(r, army))).toContain('magic-items-count')
  })

  it('warns when a character carries two items of a restricted category', () => {
    // two weapons
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true, magicItemIds: ['sword', 'sword2'] }),
    ])
    expect(rules(validateRoster(r, army))).toContain('magic-items-category')
  })

  it('errors when a non-character carries magic items', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 20, magicItemIds: ['sword'] }),
    ])
    expect(rules(validateRoster(r, army))).toContain('magic-items-noncharacter')
  })

  it('passes for a legal character loadout', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true, magicItemIds: ['sword', 'armour', 'talisman'] }),
    ])
    const rs = rules(validateRoster(r, army))
    expect(rs).not.toContain('magic-items-count')
    expect(rs).not.toContain('magic-items-category')
    expect(rs).not.toContain('magic-items-noncharacter')
  })
})

describe('magic banners require a BSB (magic-items-banner-bsb)', () => {
  // FAQ v2.20 §23.2: only a Battle Standard Bearer may carry a magic banner.
  // `mi-battle-standard` is a COMMON banner item available to every army.
  const empire = getArmy('empire')!
  const banner = 'mi-battle-standard'
  // A normal (non-BSB) character that can carry magic items.
  const generalUnit = empire.units.find((u) => u.canBeGeneral && u.isCharacter)!.id
  const bsbUnit = 'emp-battle-standard'

  const ros = (entries: RosterEntry[]): Roster => ({
    id: 'r',
    name: 't',
    armyId: 'empire',
    pointsLimit: 3000,
    entries,
  })
  const ch = (id: string, unitId: string, over: Partial<RosterEntry> = {}): RosterEntry => ({
    id,
    unitId,
    size: 1,
    optionIds: [],
    magicItemIds: [banner],
    ...over,
  })

  it('warns when a non-BSB character carries a magic banner', () => {
    const r = ros([ch('c1', generalUnit, { isGeneral: true })])
    const banners = validateRoster(r, empire).filter((v) => v.rule === 'magic-items-banner-bsb')
    expect(banners.length).toBe(1)
  })

  it('allows a magic banner on a dedicated battle-standard unit (unit.isBSB)', () => {
    const r = ros([
      ch('gen', generalUnit, { isGeneral: true, magicItemIds: [] }),
      ch('bsb', bsbUnit),
    ])
    const banners = validateRoster(r, empire).filter((v) => v.rule === 'magic-items-banner-bsb')
    expect(banners.length).toBe(0)
  })

  it('allows a magic banner on a character flagged as BSB (entry.isBSB)', () => {
    const r = ros([ch('c1', generalUnit, { isGeneral: true, isBSB: true })])
    const banners = validateRoster(r, empire).filter((v) => v.rule === 'magic-items-banner-bsb')
    expect(banners.length).toBe(0)
  })

  // OLD-63, Elfos Silvanos p.76: Lothlann always carries the Battle Banner of
  // Athel Loren; his own page fixes it, so it never asks for the BSB toggle.
  it("raises nothing for Lothlann's fixed Battle Banner of Athel Loren", () => {
    const woodElves = getArmy('wood-elves')!
    const lothlann = woodElves.units.find((u) => u.id === 'we-lothlann')!
    const r: Roster = {
      id: 'r',
      name: 't',
      armyId: 'wood-elves',
      pointsLimit: 3000,
      entries: [
        { id: 'gen', unitId: 'we-general', size: 1, optionIds: [], magicItemIds: [], isGeneral: true },
        { id: 'loth', unitId: 'we-lothlann', size: 1, optionIds: [], magicItemIds: [] },
        // A roster saved before OLD-63 that ticked the banner by hand.
        { id: 'loth2', unitId: 'we-lothlann', size: 1, optionIds: [], magicItemIds: ['mi-battle-banner-of-athel-loren'] },
      ],
    }
    expect(carriedMagicItems(r.entries[1], lothlann, woodElves).map((c) => [c.item.id, c.fixed])).toEqual([
      ['mi-battle-banner-of-athel-loren', true],
    ])
    expect(validateRoster(r, woodElves).filter((v) => v.rule === 'magic-items-banner-bsb')).toEqual([])
  })
})

describe('one Battle Standard Bearer per army (multiple-bsbs, OLD-64)', () => {
  const empire = getArmy('empire')!
  const ros = (entries: RosterEntry[]): Roster => ({
    id: 'r', name: 't', armyId: 'empire', pointsLimit: 3000, entries,
  })
  const ch = (id: string, unitId: string, over: Partial<RosterEntry> = {}): RosterEntry => ({
    id, unitId, size: 1, optionIds: [], magicItemIds: [], ...over,
  })
  const bsbFindings = (r: Roster) => validateRoster(r, empire).filter((v) => v.rule === 'multiple-bsbs')

  it('warns when Ludwig is toggled BSB alongside the dedicated Battle Standard Bearer', () => {
    const r = ros([
      ch('gen', 'emp-general', { isGeneral: true }),
      ch('lud', 'emp-ludwig', { isBSB: true }),
      ch('bsb', 'emp-battle-standard'),
    ])
    const found = bsbFindings(r)
    expect(found).toHaveLength(1)
    expect(found[0].severity).toBe('warning')
    expect(validateRoster(r, empire, 'es').find((v) => v.rule === 'multiple-bsbs')!.message).toMatch(
      /Portaestandarte de Batalla/,
    )
  })

  it('is silent for a single toggled BSB', () => {
    const r = ros([ch('gen', 'emp-general', { isGeneral: true }), ch('lud', 'emp-ludwig', { isBSB: true })])
    expect(bsbFindings(r)).toHaveLength(0)
  })

  it('is silent when Ludwig is present but not toggled BSB', () => {
    const r = ros([
      ch('gen', 'emp-general', { isGeneral: true }),
      ch('lud', 'emp-ludwig'),
      ch('bsb', 'emp-battle-standard'),
    ])
    expect(bsbFindings(r)).toHaveLength(0)
  })
})

describe('validateRoster — clean list', () => {
  it('produces no violations for a legal 1000pt list', () => {
    const r = roster(1000, [
      entry({ unitId: 'lord', isGeneral: true, magicItemIds: ['sword'] }), // 125 chars (<=500)
      entry({ unitId: 'warriors', size: 30 }), // 150
      entry({ unitId: 'warriors', size: 30 }), // 150  -> 300 regiments >=250
    ])
    expect(validateRoster(r, army)).toEqual([])
  })
})

describe('unit group caps (unit-group-max)', () => {
  const ros = (armyId: string, entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId, pointsLimit: 2000, entries })
  const ch = (id: string, unitId: string): RosterEntry => ({ id, unitId, size: 1, optionIds: [], magicItemIds: [] })
  const groupViolations = (r: Roster, army: Army) =>
    validateRoster(r, army).filter((v) => v.rule === 'unit-group-max')

  it('Dwarfs: a runesmith + a master runesmith together → one warning', () => {
    const dwarfs = getArmy('dwarfs')!
    const r = ros('dwarfs', [ch('a', 'dw-runesmith'), ch('b', 'dw-master-runesmith')])
    const vs = groupViolations(r, dwarfs)
    expect(vs).toHaveLength(1)
    expect(vs[0].severity).toBe('warning')
  })

  it('Dwarfs: a single runesmith → no warning', () => {
    const dwarfs = getArmy('dwarfs')!
    const r = ros('dwarfs', [ch('a', 'dw-runesmith')])
    expect(groupViolations(r, dwarfs)).toHaveLength(0)
  })

  it('Vampire Counts: a vampire BSB + a wight BSB together → one warning', () => {
    const vc = getArmy('vampire-counts')!
    const r = ros('vampire-counts', [ch('a', 'vc-vampire-bsb'), ch('b', 'vc-wight-bsb')])
    expect(groupViolations(r, vc)).toHaveLength(1)
  })

  it('Vampire Counts: a single vampire BSB → no warning', () => {
    const vc = getArmy('vampire-counts')!
    const r = ros('vampire-counts', [ch('a', 'vc-vampire-bsb')])
    expect(groupViolations(r, vc)).toHaveLength(0)
  })
})

describe('magic-item uniqueness', () => {
  const empire = getArmy('empire')!
  const empChar = empire.units.find((u) => u.isCharacter)!.id
  const chaos = getArmy('chaos')!
  const chaosChar = chaos.units.find((u) => u.isCharacter)!.id
  const uniqueViolations = (r: Roster, army = empire) =>
    validateRoster(r, army).filter((v) => v.rule === 'magic-items-unique')
  const ros = (armyId: string, entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId, pointsLimit: 2000, entries })
  const ch = (id: string, unitId: string, items: string[]): RosterEntry => ({ id, unitId, size: 1, optionIds: [], magicItemIds: items })

  it('flags the same normal item carried by two characters', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-sword-of-strength']), ch('b', empChar, ['mi-sword-of-strength'])])
    expect(uniqueViolations(r)).toHaveLength(1)
    expect(uniqueViolations(r)[0].severity).toBe('error')
  })
  it('allows two Dispel Scrolls', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-dispel-scroll']), ch('b', empChar, ['mi-dispel-scroll'])])
    expect(uniqueViolations(r)).toHaveLength(0)
  })
  it('allows two Familiars', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-power-familiar']), ch('b', empChar, ['mi-power-familiar'])])
    expect(uniqueViolations(r)).toHaveLength(0)
  })
  it('allows two Chaos Armours', () => {
    const r = ros('chaos', [ch('a', chaosChar, ['mi-chaos-armour']), ch('b', chaosChar, ['mi-chaos-armour'])])
    expect(uniqueViolations(r, chaos)).toHaveLength(0)
  })
  it('mixed: one normal dup + one dispel-scroll dup → exactly one violation', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-sword-of-strength', 'mi-dispel-scroll']), ch('b', empChar, ['mi-sword-of-strength', 'mi-dispel-scroll'])])
    expect(uniqueViolations(r)).toHaveLength(1)
  })
  it('clean roster → no violation', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-sword-of-strength']), ch('b', empChar, ['mi-dispel-scroll'])])
    expect(uniqueViolations(r)).toHaveLength(0)
  })
  // FAQ v2.20 §19.3: Power/Destroy scrolls + Healing/Strength potions are "unlimited"...
  it('allows two Power Scrolls', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-power-scroll']), ch('b', empChar, ['mi-power-scroll'])])
    expect(uniqueViolations(r)).toHaveLength(0)
  })
  it('allows two Healing Potions', () => {
    const r = ros('empire', [ch('a', empChar, ['mi-healing-potion']), ch('b', empChar, ['mi-healing-potion'])])
    expect(uniqueViolations(r)).toHaveLength(0)
  })
  // ...but every OTHER scroll stays unique (e.g. the Skaven Warp Storm Scroll).
  it('still flags two Warp Storm Scrolls (non-exception scroll)', () => {
    const skaven = getArmy('skaven')!
    const skChar = skaven.units.find((u) => u.isCharacter)!.id
    const r = ros('skaven', [ch('a', skChar, ['mi-warp-storm-scroll']), ch('b', skChar, ['mi-warp-storm-scroll'])])
    expect(uniqueViolations(r, skaven)).toHaveLength(1)
  })
})

// FAQ v2.20 §19.5: at most one crown and one helm per character (one of each is fine).
describe('crown/helm exclusivity (magic-items-exclusive-group)', () => {
  const empire = getArmy('empire')!
  const lord = empire.units.find((u) => u.isCharacter && u.characterRank === 'lord')!.id
  const groupViolations = (items: string[]) =>
    validateRoster(
      { id: 'r', name: 't', armyId: 'empire', pointsLimit: 2000, entries: [
        { id: 'a', unitId: lord, size: 1, optionIds: [], magicItemIds: items, isGeneral: true },
      ] },
      empire,
    ).filter((v) => v.rule === 'magic-items-exclusive-group')

  it('flags two crowns on one character', () => {
    expect(groupViolations(['mi-crown-of-sorcery', 'mi-crown-of-power'])).toHaveLength(1)
  })
  it('flags two helms on one character', () => {
    expect(groupViolations(['mi-dragon-helm', 'mi-golden-crown-of-atrazar'])).toHaveLength(1)
  })
  it('allows one crown plus one helm', () => {
    expect(groupViolations(['mi-crown-of-power', 'mi-dragon-helm'])).toHaveLength(0)
  })
  it('allows a single crown', () => {
    expect(groupViolations(['mi-crown-of-sorcery'])).toHaveLength(0)
  })
})

// Reino del Caos p.56: a model may bear only one Mark of Chaos (the four marks
// share exclusiveGroup 'mark'). Validated as options-exclusive-group.
describe('one Mark of Chaos per model (options-exclusive-group)', () => {
  const chaos = getArmy('chaos')!
  // A generic Chaos character that offers all four marks as options.
  const lord = chaos.units.find((u) => (u.options ?? []).some((o) => o.exclusiveGroup === 'mark'))!.id
  const markViolations = (optionIds: string[]) =>
    validateRoster(
      { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
        { id: 'a', unitId: lord, size: 1, optionIds, magicItemIds: [], isGeneral: true },
      ] },
      chaos,
    ).filter((v) => v.rule === 'options-exclusive-group')

  it('flags two Marks of Chaos on one character', () => {
    const v = markViolations(['mark-khorne', 'mark-nurgle'])
    expect(v).toHaveLength(1)
    expect(v[0].severity).toBe('warning')
  })
  it('flags three Marks of Chaos on one character', () => {
    expect(markViolations(['mark-khorne', 'mark-nurgle', 'mark-slaanesh'])).toHaveLength(1)
  })
  it('allows a single Mark of Chaos', () => {
    expect(markViolations(['mark-khorne'])).toHaveLength(0)
  })
  it('allows no Mark of Chaos', () => {
    expect(markViolations([])).toHaveLength(0)
  })
  it('localizes the warning (EN/ES)', () => {
    const r = { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
      { id: 'a', unitId: lord, size: 1, optionIds: ['mark-khorne', 'mark-nurgle'], magicItemIds: [], isGeneral: true },
    ] }
    const en = validateRoster(r, chaos, 'en').find((v) => v.rule === 'options-exclusive-group')!
    const es = validateRoster(r, chaos, 'es').find((v) => v.rule === 'options-exclusive-group')!
    expect(en.message).toContain('only one Mark of Chaos')
    expect(es.message).toContain('una Marca del Caos')
  })
})

// Reglamento printed p.30: the armour-save table never combines light and
// heavy armour — a model wears one or the other. Reino del Caos p.100 adds
// Chaos armour to the same choice. Every unit offering two of them puts them in
// exclusiveGroup 'armour' (pinned army-wide in armies.test.ts).
describe('one kind of body armour per model (options-exclusive-group)', () => {
  const chaos = getArmy('chaos')!
  const roster = (optionIds: string[]) => ({
    id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
      { id: 'gen', unitId: 'ch-lord', size: 1, optionIds: [], magicItemIds: [], isGeneral: true },
      { id: 'og', unitId: 'ch-ogres', size: 3, optionIds, magicItemIds: [] },
    ],
  })
  const armourViolations = (optionIds: string[]) =>
    validateRoster(roster(optionIds), chaos).filter((v) => v.rule === 'options-exclusive-group')

  it('flags a unit that buys both light and heavy armour', () => {
    const v = armourViolations(['light-armour', 'heavy-armour'])
    expect(v).toHaveLength(1)
    expect(v[0].severity).toBe('warning')
    expect(v[0].entryId).toBe('og')
  })
  it('flags heavy armour plus Chaos armour on a Chaos character', () => {
    const v = validateRoster(
      { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
        { id: 'gen', unitId: 'ch-lord', size: 1, optionIds: ['heavy-armour', 'chaos-armour'], magicItemIds: [], isGeneral: true },
      ] },
      chaos,
    ).filter((x) => x.rule === 'options-exclusive-group')
    expect(v).toHaveLength(1)
    expect(v[0].entryId).toBe('gen')
  })
  it('allows either one alone, or neither', () => {
    expect(armourViolations(['light-armour'])).toHaveLength(0)
    expect(armourViolations(['heavy-armour', 'shield'])).toHaveLength(0)
    expect(armourViolations([])).toHaveLength(0)
  })
  it('localizes the warning (EN/ES)', () => {
    const r = roster(['light-armour', 'heavy-armour'])
    const en = validateRoster(r, chaos, 'en').find((v) => v.rule === 'options-exclusive-group')!
    const es = validateRoster(r, chaos, 'es').find((v) => v.rule === 'options-exclusive-group')!
    expect(en.message).toContain('a model may carry only one kind of armour (carries 2)')
    expect(es.message).toContain('una miniatura sólo puede portar un tipo de armadura (lleva 2)')
  })
})

// Reino del Caos pp.100-102: a Chaos character's cavalry lance is only for "una
// miniatura a caballo". EquipmentOption.requiresMount, rule option-requires-mount.
describe('a mounted-only option needs a mount (option-requires-mount)', () => {
  const chaos = getArmy('chaos')!
  const roster = (optionIds: string[], mountId?: string) => ({
    id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
      { id: 'gen', unitId: 'ch-lord', size: 1, mountId, optionIds, magicItemIds: [], isGeneral: true },
    ],
  })
  const lanceViolations = (optionIds: string[], mountId?: string) =>
    validateRoster(roster(optionIds, mountId), chaos).filter((v) => v.rule === 'option-requires-mount')

  it('flags a cavalry lance on a character on foot', () => {
    const v = lanceViolations(['cav-lance'])
    expect(v).toHaveLength(1)
    expect(v[0].severity).toBe('warning')
    expect(v[0].entryId).toBe('gen')
  })
  it('allows it on any mount', () => {
    expect(lanceViolations(['cav-lance'], 'mount-chaos-steed')).toHaveLength(0)
    expect(lanceViolations(['cav-lance', 'mark-khorne'], 'mount-juggernaut')).toHaveLength(0)
  })
  it('says nothing when no mounted-only option is chosen', () => {
    expect(lanceViolations(['shield'])).toHaveLength(0)
  })
  it('localizes the warning (EN/ES)', () => {
    const r = roster(['cav-lance'])
    const en = validateRoster(r, chaos, 'en').find((v) => v.rule === 'option-requires-mount')!
    const es = validateRoster(r, chaos, 'es').find((v) => v.rule === 'option-requires-mount')!
    expect(en.message).toBe('Chaos Lord: Cavalry lance is only for a mounted model — choose a mount or drop it.')
    expect(es.message).toBe('Comandante del Caos: Lanza de caballería sólo sirve a una miniatura montada — elige una montura o quita la opción.')
  })
  it('barding left behind after a change of mount is flagged as stale', () => {
    const v = validateRoster(roster(['mount-chaos-steed-barding', 'mark-khorne'], 'mount-juggernaut'), chaos)
      .filter((x) => x.rule === 'mount-options-stale')
    expect(v).toHaveLength(1)
  })
})

// Reino del Caos pp.100-101: a daemonic mount requires the matching Mark of Chaos.
describe('daemonic mount requires its Mark (mount-requires-option)', () => {
  const chaos = getArmy('chaos')!
  const mountViolations = (optionIds: string[], mountId: string) =>
    validateRoster(
      { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
        { id: 'a', unitId: 'ch-lord', size: 1, optionIds, magicItemIds: [], mountId, isGeneral: true },
      ] },
      chaos,
    ).filter((v) => v.rule === 'mount-requires-option')

  it('flags a Juggernaut without the Mark of Khorne', () => {
    expect(mountViolations([], 'mount-juggernaut')).toHaveLength(1)
  })
  it('allows a Juggernaut with the Mark of Khorne', () => {
    expect(mountViolations(['mark-khorne'], 'mount-juggernaut')).toHaveLength(0)
  })
  it('flags a Disc of Tzeentch without its Mark', () => {
    expect(mountViolations([], 'mount-disc')).toHaveLength(1)
  })
  it('allows the Chaos Steed with no Mark (not a daemonic mount)', () => {
    expect(mountViolations([], 'mount-chaos-steed')).toHaveLength(0)
  })
  it('localizes the warning (EN/ES)', () => {
    const r = { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 2000, entries: [
      { id: 'a', unitId: 'ch-lord', size: 1, optionIds: [], magicItemIds: [], mountId: 'mount-juggernaut', isGeneral: true },
    ] }
    const en = validateRoster(r, chaos, 'en').find((v) => v.rule === 'mount-requires-option')!
    const es = validateRoster(r, chaos, 'es').find((v) => v.rule === 'mount-requires-option')!
    expect(en.message).toContain('requires')
    expect(es.message).toContain('requiere')
  })
})

// FAQ v2.20 §19.1: a magic shield is a slot separate from magic armour (one of each allowed).
describe('magic shield separate from armour (magic-items-category)', () => {
  const empire = getArmy('empire')!
  const lord = empire.units.find((u) => u.isCharacter && u.characterRank === 'lord')!.id
  const catViolations = (items: string[]) =>
    validateRoster(
      { id: 'r', name: 't', armyId: 'empire', pointsLimit: 2000, entries: [
        { id: 'a', unitId: lord, size: 1, optionIds: [], magicItemIds: items, isGeneral: true },
      ] },
      empire,
    ).filter((v) => v.rule === 'magic-items-category')

  it('allows one magic armour plus one magic shield', () => {
    expect(catViolations(['mi-meteoric-iron-armour', 'mi-enchanted-shield'])).toHaveLength(0)
  })
  it('flags two magic shields', () => {
    expect(catViolations(['mi-enchanted-shield', 'mi-spelled-shield'])).toHaveLength(1)
  })
})

describe('ratio caps (unit-ratio-max)', () => {
  const ratioArmy: Army = {
    id: 'ratio',
    name: 'Ratio Army',
    composition: STANDARD_5E_COMPOSITION,
    magicItems: [],
    units: [
      { id: 'slann', name: 'Slann', role: 'character', pointsPerModel: 300, isCharacter: true, canBeGeneral: true },
      { id: 'core', name: 'Core Regiment', role: 'regiment', pointsPerModel: 5, minSize: 1 },
      { id: 'tree', name: 'Treeman', role: 'monster', pointsPerModel: 285 },
      { id: 'tg', name: 'Temple Guard', role: 'regiment', pointsPerModel: 18 },
      { id: 'terra', name: 'Terradons', role: 'regiment', pointsPerModel: 30 },
      { id: 'rbt', name: 'Bolt Thrower', role: 'warmachine', pointsPerModel: 100 },
      { id: 'combo', name: 'Combo Unit', role: 'regiment', pointsPerModel: 10 },
      { id: 'ng', name: 'Night Goblins', role: 'regiment', pointsPerModel: 2.5 },
      { id: 'hoppers', name: 'Squig Hoppers', role: 'regiment', pointsPerModel: 25 },
      { id: 'monks', name: 'Plague Monks', role: 'regiment', pointsPerModel: 6 },
      { id: 'censers', name: 'Plague Censer Bearers', role: 'regiment', pointsPerModel: 15 },
      { id: 'champ', name: 'Champion', role: 'character', pointsPerModel: 60, isCharacter: true },
      { id: 'bsb', name: 'Battle Standard', role: 'character', pointsPerModel: 110, isCharacter: true },
    ],
    selectionRules: {
      ratioCaps: [
        { unitId: 'tree', perPoints: 1000, absoluteMax: 3, labelEn: 'Treeman', labelEs: 'Hombre Árbol' },
        { unitId: 'tg', perUnit: { ids: ['slann'] }, labelEn: 'Temple Guard', labelEs: 'Guardia' },
        { unitId: 'terra', perUnit: { ids: ['slann'] }, floor: 1, labelEn: 'Terradons', labelEs: 'Terradones' },
        { unitId: 'rbt', perUnit: { ids: ['core'], multiplier: 2, minSize: 10 }, labelEn: 'Bolt Throwers', labelEs: 'Lanzavirotes' },
        // Exercises every term at once: floor(pts/1000) + 1×core, raised to floor 1, capped at 5.
        { unitId: 'combo', perPoints: 1000, perUnit: { ids: ['core'] }, floor: 1, absoluteMax: 5, labelEn: 'Combo', labelEs: 'Combo' },
        // Capped-side countModels: limit is 5 × (ng entries); capped quantity is summed hopper MODELS.
        { unitId: 'hoppers', countModels: true, perUnit: { ids: ['ng'], multiplier: 5 }, labelEn: 'Squig Hoppers', labelEs: 'Saltarines' },
        // Both sides countModels + fractional multiplier; limit = floor(0.5 × monk models), capped at 10.
        { unitId: 'censers', countModels: true, perUnit: { ids: ['monks'], multiplier: 0.5, countModels: true }, absoluteMax: 10, labelEn: 'Censer Bearers', labelEs: 'Portaincensarios' },
        // sharedWith: one champion or battle standard per core regiment, not both.
        { unitId: 'champ', sharedWith: ['bsb'], perUnit: { ids: ['core'] }, labelEn: 'Champion or BSB', labelEs: 'Paladín o PBE' },
      ],
    },
  }
  const ros = (pointsLimit: number, entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId: 'ratio', pointsLimit, entries })
  const e = (id: string, unitId: string, size = 1): RosterEntry => ({ id, unitId, size, optionIds: [], magicItemIds: [] })
  const ratioViolations = (r: Roster) => validateRoster(r, ratioArmy).filter((v) => v.rule === 'unit-ratio-max')

  it('perPoints: Treeman capped by points and absoluteMax', () => {
    expect(ratioViolations(ros(3000, [e('1', 'tree'), e('2', 'tree'), e('3', 'tree')]))).toHaveLength(0)
    expect(ratioViolations(ros(3000, [e('1', 'tree'), e('2', 'tree'), e('3', 'tree'), e('4', 'tree')]))).toHaveLength(1)
    expect(ratioViolations(ros(5000, [e('1', 'tree'), e('2', 'tree'), e('3', 'tree'), e('4', 'tree')]))).toHaveLength(1)
  })

  it('perPoints: skipped when pointsLimit is 0', () => {
    expect(ratioViolations(ros(0, [e('1', 'tree'), e('2', 'tree'), e('3', 'tree'), e('4', 'tree')]))).toHaveLength(0)
  })

  it('perUnit: Temple Guard capped by Slann count', () => {
    expect(ratioViolations(ros(2000, [e('s', 'slann'), e('1', 'tg')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [e('s', 'slann'), e('1', 'tg'), e('2', 'tg')]))).toHaveLength(1)
  })

  it('floor: Terradons allowed up to 1 even with 0 Slann; 2nd flags', () => {
    expect(ratioViolations(ros(2000, [e('1', 'terra')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [e('1', 'terra'), e('2', 'terra')]))).toHaveLength(1)
  })

  it('floor loses to a higher computed limit (2 Slann → 2 Terradons allowed)', () => {
    const twoSlann = [e('s1', 'slann'), e('s2', 'slann')]
    expect(ratioViolations(ros(2000, [...twoSlann, e('1', 'terra'), e('2', 'terra')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [...twoSlann, e('1', 'terra'), e('2', 'terra'), e('3', 'terra')]))).toHaveLength(1)
  })

  it('combined terms: perPoints + perUnit add, then floor raises and absoluteMax caps', () => {
    // 2000 pts → floor(2) + 1 core(size≥1) = 3 allowed; 3 OK, 4 flags.
    const oneCore = [e('c', 'core', 1)]
    expect(ratioViolations(ros(2000, [...oneCore, e('1', 'combo'), e('2', 'combo'), e('3', 'combo')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [...oneCore, e('1', 'combo'), e('2', 'combo'), e('3', 'combo'), e('4', 'combo')]))).toHaveLength(1)
    // 0 pts + no core → computed = max(0, floor 1) = 1; 1 OK, 2 flags.
    expect(ratioViolations(ros(0, [e('1', 'combo')]))).toHaveLength(0)
    expect(ratioViolations(ros(0, [e('1', 'combo'), e('2', 'combo')]))).toHaveLength(1)
    // High points → floor(10)+1 = 11, capped at absoluteMax 5; 5 OK, 6 flags.
    expect(ratioViolations(ros(10000, [...oneCore, ...Array.from({ length: 5 }, (_, i) => e(`x${i}`, 'combo'))]))).toHaveLength(0)
    expect(ratioViolations(ros(10000, [...oneCore, ...Array.from({ length: 6 }, (_, i) => e(`x${i}`, 'combo'))]))).toHaveLength(1)
  })

  it('multiplier + minSize: only regiments of 10+ count, ×2', () => {
    expect(ratioViolations(ros(2000, [e('c', 'core', 10), e('1', 'rbt'), e('2', 'rbt')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [e('c', 'core', 10), e('1', 'rbt'), e('2', 'rbt'), e('3', 'rbt')]))).toHaveLength(1)
    expect(ratioViolations(ros(2000, [e('c', 'core', 9), e('1', 'rbt')]))).toHaveLength(1)
  })

  it('count 0: a capped unit not taken is never flagged', () => {
    expect(ratioViolations(ros(2000, [e('s', 'slann')]))).toHaveLength(0)
  })

  it('message is bilingual', () => {
    const en = validateRoster(ros(2000, [e('s', 'slann'), e('1', 'tg'), e('2', 'tg')]), ratioArmy)
    const es = validateRoster(ros(2000, [e('s', 'slann'), e('1', 'tg'), e('2', 'tg')]), ratioArmy, 'es')
    expect(en.find((v) => v.rule === 'unit-ratio-max')?.message).toContain('only 1 allowed')
    expect(es.find((v) => v.rule === 'unit-ratio-max')?.message).toContain('sólo se permiten 1')
  })

  it('sharedWith: a unit sharing the slot counts toward the cap', () => {
    const core = e('c', 'core', 10)
    expect(ratioViolations(ros(2000, [core, e('1', 'champ')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [core, e('1', 'bsb')]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [core, e('1', 'champ'), e('2', 'bsb')]))).toHaveLength(1)
    expect(ratioViolations(ros(2000, [core, e('c2', 'core', 10), e('1', 'champ'), e('2', 'bsb')]))).toHaveLength(0)
  })

  it('capped-side countModels: one entry of summed models, not entry count', () => {
    // 1 ng entry → limit = 5 models. A single hoppers entry of size 5 is OK; size 6 flags.
    expect(ratioViolations(ros(2000, [e('n', 'ng', 1), e('h', 'hoppers', 5)]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [e('n', 'ng', 1), e('h', 'hoppers', 6)]))).toHaveLength(1)
  })

  it('basis-side countModels + fractional multiplier rounds down', () => {
    // 1 monks entry size 15 → 0.5 × 15 = 7.5 → floor 7. A censers entry size 7 OK, size 8 flags.
    expect(ratioViolations(ros(2000, [e('m', 'monks', 15), e('c', 'censers', 7)]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [e('m', 'monks', 15), e('c', 'censers', 8)]))).toHaveLength(1)
  })

  it('basis-side countModels message floors the displayed limit (7, not 7.5)', () => {
    const en = validateRoster(ros(2000, [e('m', 'monks', 15), e('c', 'censers', 8)]), ratioArmy)
    const msg = en.find((v) => v.rule === 'unit-ratio-max')?.message
    expect(msg).toContain('only 7 allowed')
    expect(msg).not.toContain('7.5')
  })

  it('absoluteMax clamps under model basis', () => {
    // monks size 40 → 0.5 × 40 = 20, clamped to 10. censers size 10 OK, 11 flags.
    expect(ratioViolations(ros(2000, [e('m', 'monks', 40), e('c', 'censers', 10)]))).toHaveLength(0)
    expect(ratioViolations(ros(2000, [e('m', 'monks', 40), e('c', 'censers', 11)]))).toHaveLength(1)
  })
})

describe('dependencies (unit-requires)', () => {
  const depArmy: Army = {
    id: 'dep',
    name: 'Dep Army',
    composition: STANDARD_5E_COMPOSITION,
    magicItems: [],
    units: [
      { id: 'hero-a', name: 'Hero A', role: 'character', pointsPerModel: 100, isCharacter: true, canBeGeneral: true },
      { id: 'hero-b', name: 'Hero B', role: 'character', pointsPerModel: 100, isCharacter: true, canBeGeneral: true },
      { id: 'special', name: 'Special Character', role: 'character', pointsPerModel: 150, isCharacter: true },
      { id: 'witch', name: 'Witch Regiment', role: 'regiment', pointsPerModel: 10, minSize: 1 },
      { id: 'dual', name: 'Dual Dependant', role: 'character', pointsPerModel: 120, isCharacter: true },
    ],
    selectionRules: {
      dependencies: [
        { unitId: 'special', requiresAnyOf: ['witch'], labelEn: 'Special Character', labelEs: 'Personaje Especial' },
        { unitId: 'hero-a', requiresAnyOf: ['hero-b'], labelEn: 'Hero A', labelEs: 'Héroe A' },
        { unitId: 'hero-b', requiresAnyOf: ['hero-a'], labelEn: 'Hero B', labelEs: 'Héroe B' },
        { unitId: 'dual', requiresAnyOf: ['hero-a', 'hero-b'], labelEn: 'Dual', labelEs: 'Dual' },
      ],
    },
  }
  const ros = (entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId: 'dep', pointsLimit: 2000, entries })
  const e = (id: string, unitId: string): RosterEntry => ({ id, unitId, size: 1, optionIds: [], magicItemIds: [] })
  const depViolations = (r: Roster) => validateRoster(r, depArmy).filter((v) => v.rule === 'unit-requires')

  it('flags a special character without its prerequisite', () => {
    expect(depViolations(ros([e('1', 'special')]))).toHaveLength(1)
  })

  it('passes when the prerequisite is present', () => {
    expect(depViolations(ros([e('1', 'special'), e('2', 'witch')]))).toHaveLength(0)
  })

  it('does not flag a prerequisite-less list (unit not taken)', () => {
    expect(depViolations(ros([e('2', 'witch')]))).toHaveLength(0)
  })

  it('mutual dependency: one without the other flags; both together pass', () => {
    expect(depViolations(ros([e('1', 'hero-a')]))).toHaveLength(1)
    expect(depViolations(ros([e('1', 'hero-a'), e('2', 'hero-b')]))).toHaveLength(0)
  })

  it('requiresGeneral: the prerequisite must be the General, not just present', () => {
    const generalDep: Army = {
      ...depArmy,
      selectionRules: { dependencies: [{ unitId: 'special', requiresAnyOf: ['hero-a'], requiresGeneral: true, labelEn: 'S', labelEs: 'S' }] },
    }
    const check = (entries: RosterEntry[]) => validateRoster(ros(entries), generalDep).filter((v) => v.rule === 'unit-requires')
    expect(check([{ ...e('1', 'hero-a'), isGeneral: true }, e('2', 'special')])).toHaveLength(0)
    expect(check([e('1', 'hero-a'), { ...e('3', 'hero-b'), isGeneral: true }, e('2', 'special')])).toHaveLength(1)
  })

  it('message is bilingual and names the prerequisite', () => {
    const en = validateRoster(ros([e('1', 'special')]), depArmy)
    const es = validateRoster(ros([e('1', 'special')]), depArmy, 'es')
    expect(en.find((v) => v.rule === 'unit-requires')?.message).toContain('requires Witch Regiment')
    expect(es.find((v) => v.rule === 'unit-requires')?.message).toContain('requiere')
  })

  it('requiresAnyOf with multiple prereqs: satisfied by EITHER; message joins both', () => {
    // Either prerequisite present → no warning.
    expect(depViolations(ros([e('1', 'dual'), e('2', 'hero-a'), e('3', 'hero-b')]))).toHaveLength(0)
    expect(depViolations(ros([e('1', 'dual'), e('2', 'hero-b'), e('3', 'hero-a')]))).toHaveLength(0)
    // Neither present → one warning naming both prereqs.
    const vs = depViolations(ros([e('1', 'dual')]))
    expect(vs).toHaveLength(1)
    expect(vs[0].message).toContain('Hero A / Hero B')
  })
})

describe('dependency/ratio batch (data)', () => {
  const e = (id: string, unitId: string, size = 1): RosterEntry => ({ id, unitId, size, optionIds: [], magicItemIds: [] })
  const ros = (armyId: string, entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId, pointsLimit: 3000, entries })

  it('Dark Elves: Kouran requires Black Guard', () => {
    const de = getArmy('dark-elves')!
    const requires = (r: Roster) => validateRoster(r, de).filter((v) => v.rule === 'unit-requires')
    expect(requires(ros('dark-elves', [e('1', 'de-kouran')]))).toHaveLength(1)
    expect(requires(ros('dark-elves', [e('1', 'de-kouran'), e('2', 'de-black-guard', 10)]))).toHaveLength(0)
  })

  it('Dark Elves: Assassin requires a host unit (FAQ §33.5)', () => {
    const de = getArmy('dark-elves')!
    const requires = (r: Roster) => validateRoster(r, de).filter((v) => v.rule === 'unit-requires')
    expect(requires(ros('dark-elves', [e('1', 'de-assassin')]))).toHaveLength(1)
    expect(requires(ros('dark-elves', [e('1', 'de-assassin'), e('2', 'de-corsairs', 10)]))).toHaveLength(0)
  })

  it('Skaven: Assassins require a Sewer (Gutter) Runner unit (FAQ §35.3)', () => {
    const sk = getArmy('skaven')!
    const requires = (r: Roster) => validateRoster(r, sk).filter((v) => v.rule === 'unit-requires')
    expect(requires(ros('skaven', [e('1', 'sk-assassins')]))).toHaveLength(1)
    expect(requires(ros('skaven', [e('1', 'sk-assassins'), e('2', 'sk-sewer-runners', 5)]))).toHaveLength(0)
  })

  it('Chaos: daemons require a same-god character; a Mark satisfies it (FAQ §31.4)', () => {
    const chaos = getArmy('chaos')!
    const requires = (r: Roster) => validateRoster(r, chaos).filter((v) => v.rule === 'unit-requires')
    const lordWith = (mark: string): RosterEntry => ({ id: 'L', unitId: 'ch-lord', size: 1, optionIds: [mark], magicItemIds: [] })
    // Bloodletters (Khorne) with no Khorne character → warning.
    expect(requires(ros('chaos', [e('1', 'ch-bloodletters', 10)]))).toHaveLength(1)
    // Satisfied by a fixed-god Khorne character (a Bloodthirster).
    expect(requires(ros('chaos', [e('1', 'ch-bloodletters', 10), e('2', 'ch-bloodthirster')]))).toHaveLength(0)
    // Satisfied by a generic Chaos Lord bearing the Mark of Khorne.
    expect(requires(ros('chaos', [e('1', 'ch-bloodletters', 10), lordWith('mark-khorne')]))).toHaveLength(0)
    // A WRONG-god Mark (Slaanesh) does NOT satisfy Khorne daemons.
    expect(requires(ros('chaos', [e('1', 'ch-bloodletters', 10), lordWith('mark-slaanesh')]))).toHaveLength(1)
  })

  it('Orcs & Goblins: Rock Lobber (Small) requires an orc unit', () => {
    const og = getArmy('orcs-and-goblins')!
    const requires = (r: Roster) => validateRoster(r, og).filter((v) => v.rule === 'unit-requires')
    expect(requires(ros('orcs-and-goblins', [e('1', 'og-rock-lobber-small')]))).toHaveLength(1)
    expect(requires(ros('orcs-and-goblins', [e('1', 'og-rock-lobber-small'), e('2', 'og-orc-boyz', 10)]))).toHaveLength(0)
  })

  it('Orcs & Goblins: Night Goblin Fanatics require a Night Goblin unit present', () => {
    const og = getArmy('orcs-and-goblins')!
    const requires = (r: Roster) => validateRoster(r, og).filter((v) => v.rule === 'unit-requires')
    // Fanatics with no Night Goblin unit at all → illegal (they are never an
    // independent army-list entry — always hidden in a Night Goblin unit, p.85).
    expect(requires(ros('orcs-and-goblins', [e('1', 'og-night-goblin-fanatics', 3)]))).toHaveLength(1)
    expect(requires(ros('orcs-and-goblins', [
      e('1', 'og-night-goblin-fanatics', 3), e('2', 'og-night-goblins', 20),
    ]))).toHaveLength(0)
  })

  it('Orcs & Goblins: Fanatics capped at 3 models per Night Goblin unit ENTRY, not per model', () => {
    const og = getArmy('orcs-and-goblins')!
    const ratio = (r: Roster) => validateRoster(r, og).filter((v) => v.rule === 'unit-ratio-max')
    // 1 Night Goblin entry (any size) → 3 Fanatic models allowed, 4th flags.
    // A 30-model Night Goblin unit gets the SAME allowance as a 5-model one —
    // the cap is per unit entry, it does not scale with Night Goblin headcount.
    expect(ratio(ros('orcs-and-goblins', [
      e('1', 'og-night-goblins', 30), e('2', 'og-night-goblin-fanatics', 3),
    ]))).toHaveLength(0)
    expect(ratio(ros('orcs-and-goblins', [
      e('1', 'og-night-goblins', 5), e('2', 'og-night-goblin-fanatics', 3),
    ]))).toHaveLength(0)
    expect(ratio(ros('orcs-and-goblins', [
      e('1', 'og-night-goblins', 30), e('2', 'og-night-goblin-fanatics', 4),
    ]))).toHaveLength(1)
    expect(ratio(ros('orcs-and-goblins', [
      e('1', 'og-night-goblins', 5), e('2', 'og-night-goblin-fanatics', 4),
    ]))).toHaveLength(1)
    // 2 Night Goblin entries → 6 Fanatic models allowed, 7th flags.
    expect(ratio(ros('orcs-and-goblins', [
      e('1', 'og-night-goblins', 10), e('2', 'og-night-goblins', 10),
      e('3', 'og-night-goblin-fanatics', 6),
    ]))).toHaveLength(0)
    expect(ratio(ros('orcs-and-goblins', [
      e('1', 'og-night-goblins', 10), e('2', 'og-night-goblins', 10),
      e('3', 'og-night-goblin-fanatics', 7),
    ]))).toHaveLength(1)
  })

  it('Skaven: Plague Priests capped one per Plague Monk regiment', () => {
    const sk = getArmy('skaven')!
    const ratio = (r: Roster) => validateRoster(r, sk).filter((v) => v.rule === 'unit-ratio-max')
    // 2 priests, only 1 plague-monk regiment → over the cap.
    expect(ratio(ros('skaven', [
      e('1', 'sk-plague-priest'), e('2', 'sk-plague-priest'),
      e('3', 'sk-plague-monks', 10),
    ]))).toHaveLength(1)
    // 2 priests, 2 plague-monk regiments → fine.
    expect(ratio(ros('skaven', [
      e('1', 'sk-plague-priest'), e('2', 'sk-plague-priest'),
      e('3', 'sk-plague-monks', 10), e('4', 'sk-plague-monks', 10),
    ]))).toHaveLength(0)
  })

  it('Dwarfs: Slayer regiments capped by the number of other warrior regiments', () => {
    const dw = getArmy('dwarfs')!
    const ratio = (r: Roster) => validateRoster(r, dw).filter((v) => v.rule === 'unit-ratio-max')
    // 2 Slayer regiments, only 1 warrior regiment → over the cap.
    expect(ratio(ros('dwarfs', [
      e('1', 'dw-slayers', 10), e('2', 'dw-slayers', 10),
      e('3', 'dw-warriors', 10),
    ]))).toHaveLength(1)
    // 2 Slayer regiments, 2 warrior regiments (different types) → fine.
    expect(ratio(ros('dwarfs', [
      e('1', 'dw-slayers', 10), e('2', 'dw-slayers', 10),
      e('3', 'dw-warriors', 10), e('4', 'dw-thunderers', 10),
    ]))).toHaveLength(0)
  })
})

describe('validateRoster — unit magic standards', () => {
  // 5th ed sets NO points cap on a magic standard: every army list prices it at
  // "el valor en puntos indicado en la carta". So even the priciest banner is legal
  // on any unit the list allows. See CITATIONS.md — Magic-standard caps.
  it('accepts an expensive magic standard — the army books set no points cap', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'guard', size: 10, optionIds: ['standard'], magicStandardId: 'bigbanner' }),
    ])
    expect(validateRoster(r, army).filter((v) => v.rule.startsWith('magic-standard'))).toHaveLength(0)
  })

  it('accepts a magic standard on a unit with a standard bearer', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'guard', size: 10, optionIds: ['standard'], magicStandardId: 'banner' }),
    ])
    const rs = rules(validateRoster(r, army))
    expect(rs).not.toContain('magic-standard-no-bearer')
    expect(rs).not.toContain('magic-standard-not-allowed')
    expect(rs).not.toContain('magic-standard-invalid-item')
  })

  it('warns when a magic standard is chosen without a standard bearer', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'guard', size: 10, optionIds: [], magicStandardId: 'banner' }),
    ])
    expect(rules(validateRoster(r, army))).toContain('magic-standard-no-bearer')
  })

  // Magia p.42: "Algunos carruajes de guerra también pueden portar un estandarte
  // mágico." A chariot carries it on the chariot itself — it has no standard
  // bearer on offer, so the bearer prerequisite must not apply.
  it('lets a chariot carry a magic standard without a standard bearer', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'chariot', optionIds: [], magicStandardId: 'banner' }),
    ])
    expect(validateRoster(r, army).filter((v) => v.rule.startsWith('magic-standard'))).toHaveLength(0)
  })

  it('warns when the unit is not allowed a magic standard at all', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'warriors', size: 10, magicStandardId: 'banner' }),
    ])
    expect(rules(validateRoster(r, army))).toContain('magic-standard-not-allowed')
  })

  it('warns when the chosen magic standard is not a banner item', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true }),
      entry({ unitId: 'guard', size: 10, optionIds: ['standard'], magicStandardId: 'sword' }),
    ])
    expect(rules(validateRoster(r, army))).toContain('magic-standard-invalid-item')
  })

  it('flags a duplicate banner shared by a unit standard and a character', () => {
    const r = roster(2000, [
      entry({ unitId: 'lord', isGeneral: true, isBSB: true, magicItemIds: ['banner'] }),
      entry({ unitId: 'guard', size: 10, optionIds: ['standard'], magicStandardId: 'banner' }),
    ])
    const dup = validateRoster(r, army).find((v) => v.rule === 'magic-items-unique')
    expect(dup?.severity).toBe('error')
  })
})

// OLD-8 — chariot-mount nested options: selections left over from a mount the
// character no longer rides are flagged (they contribute 0 points).
describe('stale mount options (mount-options-stale)', () => {
  const orcs = getArmy('orcs-and-goblins')!
  const ogRoster = (entries: RosterEntry[]): Roster => ({
    id: 'r',
    name: 'Waaagh',
    armyId: 'orcs-and-goblins',
    pointsLimit: 0,
    entries,
  })
  const stale = (over: Partial<RosterEntry>) =>
    validateRoster(
      ogRoster([entry({ unitId: 'og-warboss-orc', isGeneral: true, ...over })]),
      orcs,
    ).filter((v) => v.rule === 'mount-options-stale')

  it('accepts chariot options while riding that chariot', () => {
    expect(
      stale({ mountId: 'mount-boar-chariot', optionIds: ['mount-boar-chariot-crew3', 'mount-boar-chariot-shields'] }),
    ).toHaveLength(0)
  })

  it('warns when chariot options linger after switching to another mount', () => {
    const v = stale({ mountId: 'mount-war-boar', optionIds: ['mount-boar-chariot-crew3'] })
    expect(v).toHaveLength(1)
    expect(v[0].severity).toBe('warning')
  })

  it('warns when chariot options linger after dismounting entirely', () => {
    expect(stale({ optionIds: ['mount-boar-chariot-scythes'] })).toHaveLength(1)
  })

  it('localises the stale-options message', () => {
    const r = ogRoster([
      entry({ unitId: 'og-warboss-orc', isGeneral: true, optionIds: ['mount-boar-chariot-scythes'] }),
    ])
    const en = validateRoster(r, orcs, 'en').find((v) => v.rule === 'mount-options-stale')
    const es = validateRoster(r, orcs, 'es').find((v) => v.rule === 'mount-options-stale')
    expect(en?.message).toMatch(/Orc Boar Chariot/)
    expect(es?.message).toMatch(/Carruaje de Jabalíes Orco/)
  })

  it('mount and mount options never change the magic-item allowance', () => {
    const unit = orcs.units.find((u) => u.id === 'og-warboss-orc')!
    const onFoot = entry({ unitId: 'og-warboss-orc' })
    const onChariot = entry({
      unitId: 'og-warboss-orc',
      mountId: 'mount-boar-chariot',
      optionIds: ['mount-boar-chariot-crew3', 'mount-boar-chariot-crew4', 'mount-boar-chariot-shields'],
    })
    expect(magicItemAllowance(onChariot, unit)).toBe(magicItemAllowance(onFoot, unit))
    expect(magicItemAllowance(onChariot, unit)).toBe(3) // lord
  })
})

// ---- A unit that overrides the rank's allowance (OLD-58) ----------------
// Zhatan the Black is a Commander, so the chart gives him three items, but his
// own entry (Enanos del Caos printed p.63) grants a fourth: "a causa de su
// enorme estatura... puede tener hasta cuatro objetos mágicos". He is the first
// non-wizard in the data to need more than his rank allows, hence
// `magicItemSlots` on the unit.
describe('OLD-58 — a unit may override the allowance its rank gives', () => {
  const cd = getArmy('chaos-dwarfs')!
  const zhatan = cd.units.find((u) => u.id === 'cd-zhatan')!

  it('Zhatan is a lord but carries four items', () => {
    expect(zhatan.characterRank).toBe('lord')
    expect(MAGIC_ITEM_ALLOWANCE.lord).toBe(3)
    expect(magicItemAllowance(entry({ unitId: 'cd-zhatan' }), zhatan)).toBe(4)
  })

  it('every other Chaos Dwarf character still follows its rank', () => {
    for (const u of cd.units.filter((u) => u.isCharacter && u.id !== 'cd-zhatan')) {
      expect(magicItemAllowance(entry({ unitId: u.id }), u)).toBe(
        MAGIC_ITEM_ALLOWANCE[u.characterRank!],
      )
    }
  })

  it('a four-item Zhatan validates, a five-item one does not', () => {
    const overAllowance = (ids: string[]) =>
      validateRoster(
        {
          id: 'r', name: 'r', armyId: 'chaos-dwarfs', pointsLimit: 3000,
          entries: [entry({ unitId: 'cd-zhatan', isGeneral: true, magicItemIds: ids })],
        },
        cd, 'en',
      ).filter((v) => v.rule === 'magic-items-count')
    // Four items from four different restricted categories, so only the count
    // is under test here.
    const pick = (cat: string, n: number) =>
      cd.magicItems.filter((i) => i.category === cat).slice(0, n).map((i) => i.id)
    const four = [...pick('weapon', 1), ...pick('armour', 1), ...pick('ward', 1), ...pick('enchanted', 1)]
    expect(four).toHaveLength(4)
    expect(overAllowance(four)).toHaveLength(0)
    expect(overAllowance([...four, ...pick('arcane', 1)])).toHaveLength(1)
  })
})

// ---- Canonical special cases (Warhammer Magia p.30) ---------------------
// The allowance chart has two entries beyond the seven generic ranks:
//   "Wight — 1 (in addition to his Wight Blade)" and
//   "Slann Mage-Priest — +1 on normal wizard level".
// Neither needs a dedicated field: the Wight Blade is innate equipment (it
// never enters the magic-item pool) and the Slann's +1 is folded into its
// rank. These tests pin that down so the modelling can't silently drift.

describe('Wight Blade does not consume a magic-item slot', () => {
  const undead = getArmy('undead')!
  const vc = getArmy('vampire-counts')!

  // Characters whose army-list entry grants them a Wight Blade outright.
  // (Undead Knights carry one too, but they are a regiment — no allowance.)
  const bladeBearers = undead.units.filter(
    (u) => u.characterRank && u.specialRules?.some((r) => r.startsWith('Wight Blade')),
  )

  it('finds the Wight Blade bearers in the Undead list', () => {
    expect(bladeBearers.length).toBeGreaterThan(0)
  })

  it('never offers the plain Wight Blade as a selectable magic item', () => {
    // Only named special-character blades (Arkhan's, Chaos) are pool items;
    // the generic Espada Funeraria is equipment, so it costs no slot.
    for (const a of [undead, vc]) {
      const generic = a.magicItems.filter(
        (i) => /^(Wight Blade|Espada Funeraria)$/.test(i.name) || /^(Wight Blade|Espada Funeraria)$/.test(i.nameEs ?? ''),
      )
      expect(generic).toEqual([])
    }
  })

  it('leaves the bearer the full allowance of its rank', () => {
    for (const u of bladeBearers) {
      const expected = MAGIC_ITEM_ALLOWANCE[u.characterRank!]
      expect(magicItemAllowance(entry({ unitId: u.id }), u)).toBe(expected)
    }
  })

  it('accepts a Wight Lord carrying its blade plus one magic item', () => {
    const lord = vc.units.find((u) => u.id === 'vc-wight-lord')!
    expect(lord.characterRank).toBe('champion') // army list p.59 — 1 item
    // Enchanted items are unrestricted, so the count rule is tested in isolation.
    const item = vc.magicItems.find((i) => i.category === 'enchanted')!
    const r: Roster = {
      id: 'r', name: 'Host', armyId: 'vampire-counts', pointsLimit: 0,
      entries: [
        entry({ unitId: 'vc-vampire-lord', isGeneral: true }),
        entry({ unitId: 'vc-wight-lord', magicItemIds: [item.id] }),
      ],
    }
    expect(rules(validateRoster(r, vc))).not.toContain('magic-items-count')
  })

  it('rejects a Wight Lord carrying two magic items', () => {
    const two = vc.magicItems.filter((i) => i.category === 'enchanted').slice(0, 2)
    expect(two).toHaveLength(2)
    const r: Roster = {
      id: 'r', name: 'Host', armyId: 'vampire-counts', pointsLimit: 0,
      entries: [
        entry({ unitId: 'vc-vampire-lord', isGeneral: true }),
        entry({ unitId: 'vc-wight-lord', magicItemIds: two.map((i) => i.id) }),
      ],
    }
    expect(rules(validateRoster(r, vc))).toContain('magic-items-count')
  })
})

describe('Slann Mage-Priest carries one item above its wizard level', () => {
  const lizardmen = getArmy('lizardmen')!
  const slann = lizardmen.units.find((u) => u.id === 'lz-slann')!

  // Book (army list p.73): 2 items at level 1, then 3 / 4 / 5.
  const byLevel: [string[], number][] = [
    [[], 2],
    [['wizard-l2'], 3],
    [['wizard-l3'], 4],
    [['wizard-l4'], 5],
  ]

  it.each(byLevel)('allows %s → %i items', (optionIds, expected) => {
    expect(magicItemAllowance(entry({ unitId: 'lz-slann', optionIds }), slann)).toBe(expected)
  })

  it('stays exactly one above the generic wizard ladder', () => {
    const generic = [
      MAGIC_ITEM_ALLOWANCE.wizard1,
      MAGIC_ITEM_ALLOWANCE.wizard2,
      MAGIC_ITEM_ALLOWANCE.wizard3,
      MAGIC_ITEM_ALLOWANCE.wizard4,
    ]
    const actual = byLevel.map(([optionIds]) =>
      magicItemAllowance(entry({ unitId: 'lz-slann', optionIds }), slann),
    )
    expect(actual).toEqual(generic.map((n) => n + 1))
  })
})

describe('fixed magic items (OLD-63)', () => {
  // Imperio p.67-68: Karl Franz "puede tener tres objetos mágicos, dos de los
  // cuales deben ser el Martillo de Sigmar y el Sello de Plata".
  const empire = getArmy('empire')!
  const kf = (over: Partial<RosterEntry> = {}): RosterEntry =>
    entry({ unitId: 'emp-karl-franz', isGeneral: true, ...over })
  const empRoster = (entries: RosterEntry[]): Roster => ({
    id: 'r', name: 't', armyId: 'empire', pointsLimit: 3000, entries,
  })
  const itemRules = (r: Roster, a: Army = empire) =>
    rules(validateRoster(r, a)).filter((rule) => rule.startsWith('magic-items'))

  it('raises nothing for a bare Karl Franz', () => {
    expect(itemRules(empRoster([kf()]))).toEqual([])
  })

  it('counts the fixed items toward his allowance: two picks make 4 > 3', () => {
    const vs = validateRoster(empRoster([kf({ magicItemIds: ['mi-jade-amulet', 'mi-dispel-scroll'] })]), empire)
    const count = vs.find((v) => v.rule === 'magic-items-count')
    expect(count).toBeDefined()
    expect(count!.message).toContain('carries 4 magic items but may carry only 3')
  })

  it('warns when he picks a second magic armour next to the Silver Seal', () => {
    expect(itemRules(empRoster([kf({ magicItemIds: ['mi-armour-of-the-defender'] })]))).toContain(
      'magic-items-category',
    )
  })

  // The page sets the fixed loadout; validation polices only the user's picks.
  const synth: Army = {
    ...army,
    units: [
      ...army.units,
      {
        id: 'two-swords',
        name: 'Two Swords',
        role: 'character',
        pointsPerModel: 100,
        isCharacter: true,
        characterRank: 'lord',
        canBeGeneral: true,
        fixedMagicItems: [{ id: 'sword' }, { id: 'sword2' }],
      },
      {
        id: 'banner-hero',
        name: 'Banner Hero',
        role: 'character',
        pointsPerModel: 50,
        isCharacter: true,
        characterRank: 'hero',
        fixedMagicItems: [{ id: 'banner' }],
      },
    ],
  }

  it('raises no category warning for two fixed weapons', () => {
    const r = roster(2000, [entry({ unitId: 'two-swords', isGeneral: true })])
    expect(itemRules(r, synth)).not.toContain('magic-items-category')
  })

  it('raises no banner-BSB warning for a fixed banner on a non-BSB character', () => {
    const r = roster(2000, [entry({ unitId: 'lord', isGeneral: true }), entry({ unitId: 'banner-hero' })])
    expect(itemRules(r, synth)).not.toContain('magic-items-banner-bsb')
  })

  // Elfos Oscuros p.60-61: Hellebron always carries the Sword of Death and the
  // Defender Sword, two weapons. The page fixes them, so no category finding.
  it('raises no category warning for Hellebron, who carries two fixed weapons', () => {
    const darkElves = getArmy('dark-elves')!
    const r: Roster = {
      id: 'r', name: 'Host', armyId: 'dark-elves', pointsLimit: 3000,
      entries: [
        entry({ unitId: 'de-hellebron', isGeneral: true }),
        entry({ unitId: 'de-witch-elves', size: 10 }),
      ],
    }
    const hellebron = darkElves.units.find((u) => u.id === 'de-hellebron')!
    const weapons = carriedMagicItems(r.entries[0], hellebron, darkElves).filter((c) => c.item.category === 'weapon')
    expect(weapons.map((c) => c.item.id)).toEqual(['mi-sword-of-death', 'mi-defender-sword'])
    expect(itemRules(r, darkElves)).not.toContain('magic-items-category')
  })

  const uniqueMessages = (r: Roster) =>
    validateRoster(r, empire).filter((v) => v.rule === 'magic-items-unique').map((v) => v.message)

  it('flags the Hammer as not unique when two Karl Franz entries carry it', () => {
    const r = empRoster([kf({ id: 'a' }), kf({ id: 'b', isGeneral: false })])
    expect(uniqueMessages(r).some((m) => m.includes('Hammer of Sigmar'))).toBe(true)
  })

  // OLD-63: Bretonnia p.66, Paladines del Caos p.13 and Condes Vampiro p.69
  // price the page items inside the headline; locking them raises nothing.
  const bare = (armyId: string, unitId: string, isGeneral: boolean, gen = 'gen'): Roster => ({
    id: 'r', name: 't', armyId, pointsLimit: 3000,
    entries: isGeneral
      ? [entry({ id: 'x', unitId, isGeneral: true })]
      : [entry({ id: 'g', unitId: gen, isGeneral: true }), entry({ id: 'x', unitId })],
  })
  it.each([
    ['bretonnia', 'br-louen-leoncoeur', true, ''],
    ['bretonnia', 'br-armand', false, 'br-general'],
    ['chaos', 'ch-mordrek', false, 'ch-lord'],
    ['vampire-counts', 'vc-krell', false, 'vc-heinrich-kemmler'],
  ])('raises no magic-item finding for %s %s', (armyId, unitId, isGeneral, gen) => {
    const a = getArmy(armyId)!
    const r = bare(armyId, unitId, isGeneral, gen)
    expect(carriedMagicItems(r.entries.find((e) => e.id === 'x')!, a.units.find((u) => u.id === unitId)!, a).length)
      .toBeGreaterThan(0)
    expect(itemRules(r, a)).toEqual([])
  })

  // OLD-63: the High Elf and Lizardmen special characters offer 'items-on-top'
  // (user choice, owner ruling 2026-10-26); ticking it raises no magic-item finding.
  it.each([
    ['high-elves', 'he-general', 'he-alith-anar'],
    ['high-elves', 'he-general', 'he-eltharion'],
    ['high-elves', 'he-general', 'he-belannaer'],
    ['high-elves', 'he-general', 'he-korhil'],
    ['high-elves', 'he-general', 'he-tyrion'],
    ['high-elves', 'he-general', 'he-teclis'],
    ['high-elves', 'he-general', 'he-imrik'],
    ['lizardmen', 'lz-slann', 'lz-venerable-lord-kroak'],
    ['lizardmen', 'lz-slann', 'lz-itzi-bitzi'],
    ['lizardmen', 'lz-slann', 'lz-tenehuini'],
    ['lizardmen', 'lz-slann', 'lz-lord-mazdamundi'],
  ])('raises no magic-item finding for %s %s with %s ticking items-on-top', (armyId, gen, unitId) => {
    const a = getArmy(armyId)!
    const r: Roster = {
      id: 'r', name: 't', armyId, pointsLimit: 3000,
      entries: [
        entry({ id: 'g', unitId: gen, isGeneral: true }),
        entry({ id: 'x', unitId, optionIds: ['items-on-top'] }),
      ],
    }
    expect(a.units.find((u) => u.id === unitId)!.options?.map((o) => o.id)).toContain('items-on-top')
    expect(itemRules(r, a)).toEqual([])
  })

  // Altos Elfos p.93: the Sword of Teclis is Teclis's; a second High Elf picking
  // it beside him breaks uniqueness.
  it('flags the Sword of Teclis when a High Elf General picks it beside Teclis', () => {
    const he = getArmy('high-elves')!
    const r: Roster = {
      id: 'r', name: 't', armyId: 'high-elves', pointsLimit: 3000,
      entries: [
        entry({ id: 'g', unitId: 'he-general', isGeneral: true, magicItemIds: ['mi-sword-of-teclis'] }),
        entry({ id: 't', unitId: 'he-teclis' }),
      ],
    }
    expect(rules(validateRoster(r, he))).toContain('magic-items-unique')
  })

  // Bretonnia p.73-74: Armand always carries the Banner of the Lady of the Lake;
  // his page fixes it, so the banner-BSB warning never asks for the toggle.
  it("raises no banner-BSB warning for Armand's fixed banner", () => {
    const a = getArmy('bretonnia')!
    expect(rules(validateRoster(bare('bretonnia', 'br-armand', false, 'br-general'), a))).not.toContain(
      'magic-items-banner-bsb',
    )
  })

  // Paladines del Caos p.21: the Sword of Transformation is Mordrek's; a second
  // character picking it beside him breaks uniqueness.
  it('flags the Sword of Transformation when a Chaos Lord picks it beside Mordrek', () => {
    const chaos = getArmy('chaos')!
    const r: Roster = {
      id: 'r', name: 't', armyId: 'chaos', pointsLimit: 3000,
      entries: [
        entry({ id: 'g', unitId: 'ch-lord', isGeneral: true, magicItemIds: ['mi-sword-of-transformation'] }),
        entry({ id: 'm', unitId: 'ch-mordrek' }),
      ],
    }
    expect(rules(validateRoster(r, chaos))).toContain('magic-items-unique')
  })

  it('flags the Hammer when a General picks it beside Karl Franz', () => {
    const r = empRoster([
      kf({ id: 'a' }),
      entry({ id: 'b', unitId: 'emp-general', magicItemIds: ['mi-hammer-of-sigmar'] }),
    ])
    expect(uniqueMessages(r).some((m) => m.includes('Hammer of Sigmar'))).toBe(true)
  })
})

// ---- OLD-69: limits a character's own page sets -------------------------
// Engine behaviour on a synthetic army; the per-character data is pinned in
// the data block below.
describe('OLD-69 — page limits on a character (engine)', () => {
  const synth: Army = {
    ...army,
    units: [
      ...army.units,
      // "Has one magic item, the sword; no other" (an Elector Count).
      {
        id: 'only-fixed', name: 'Only Fixed', role: 'character', pointsPerModel: 90,
        isCharacter: true, characterRank: 'lord', canBeGeneral: true,
        magicItemSlots: 1, fixedMagicItems: [{ id: 'sword' }], allowedMagicItems: [],
      },
      // "May take the sword; no other magic item" (Ludwig).
      {
        id: 'sword-only', name: 'Sword Only', role: 'character', pointsPerModel: 70,
        isCharacter: true, characterRank: 'hero', canBeBSB: true, bsbPoints: 50,
        magicItemSlots: 1, allowedMagicItems: ['sword'],
      },
      // Two runic items that count as magic items, one extra that does not.
      {
        id: 'rune-hero', name: 'Rune Hero', role: 'character', pointsPerModel: 100,
        isCharacter: true, characterRank: 'hero',
        fixedExtras: [
          { id: 'weapon-runes', name: 'Weapon Runes', points: 50, magicItem: true, uniqueItemIds: ['sword'] },
          { id: 'defence-runes', name: 'Defence Runes', points: 30, magicItem: true },
          { id: 'cart', name: 'Cart', points: 20 },
        ],
      },
    ],
  }
  const itemRules = (entries: RosterEntry[]) =>
    rules(validateRoster(roster(3000, [entry({ unitId: 'lord', isGeneral: true }), ...entries]), synth))
      .filter((r) => r.startsWith('magic-items'))
  const unitOf = (id: string) => synth.units.find((u) => u.id === id)!

  it('raises nothing for a bare only-fixed character', () => {
    expect(itemRules([entry({ unitId: 'only-fixed' })])).toEqual([])
  })

  it('raises magic-items-not-allowed (and the count) for any bought item', () => {
    const vs = validateRoster(
      roster(3000, [entry({ unitId: 'lord', isGeneral: true }), entry({ id: 'x', unitId: 'only-fixed', magicItemIds: ['talisman'] })]),
      synth,
    )
    const notAllowed = vs.filter((v) => v.rule === 'magic-items-not-allowed')
    expect(notAllowed).toHaveLength(1)
    expect(notAllowed[0]).toMatchObject({ severity: 'warning', entryId: 'x' })
    expect(notAllowed[0].message).toBe('Only Fixed: may carry no magic items besides their own (Lucky Charm is not allowed).')
    expect(rules(vs)).toContain('magic-items-count')
  })

  it('lets an allow-listed item through and flags anything else, a banner on a BSB included', () => {
    expect(itemRules([entry({ unitId: 'sword-only', magicItemIds: ['sword'] })])).toEqual([])
    expect(itemRules([entry({ unitId: 'sword-only', magicItemIds: ['talisman'] })])).toEqual(['magic-items-not-allowed'])
    expect(itemRules([entry({ unitId: 'sword-only', isBSB: true, magicItemIds: ['banner'] })])).toEqual([
      'magic-items-not-allowed',
    ])
  })

  it('isMagicItemAllowed follows the allow-list, keeps fixed items, and lets any unit without one pick freely', () => {
    expect(isMagicItemAllowed(unitOf('sword-only'), 'sword')).toBe(true)
    expect(isMagicItemAllowed(unitOf('sword-only'), 'talisman')).toBe(false)
    expect(isMagicItemAllowed(unitOf('only-fixed'), 'sword')).toBe(true)
    expect(isMagicItemAllowed(unitOf('only-fixed'), 'sword2')).toBe(false)
    expect(isMagicItemAllowed(unitOf('lord'), 'talisman')).toBe(true)
  })

  it('counts each rune group flagged magicItem as one used slot', () => {
    expect(usedMagicItemSlots(entry({ unitId: 'rune-hero' }), unitOf('rune-hero'), synth)).toBe(2)
    expect(usedMagicItemSlots(entry({ unitId: 'rune-hero', magicItemIds: ['talisman'] }), unitOf('rune-hero'), synth)).toBe(3)
    expect(itemRules([entry({ unitId: 'rune-hero' })])).toEqual([])
    const vs = validateRoster(
      roster(3000, [entry({ unitId: 'lord', isGeneral: true }), entry({ unitId: 'rune-hero', magicItemIds: ['talisman'] })]),
      synth,
    )
    expect(vs.find((v) => v.rule === 'magic-items-count')?.message).toBe(
      'Rune Hero: carries 3 magic items but may carry only 2.',
    )
  })

  it('counts a rune group master rune toward army uniqueness', () => {
    const unique = (entries: RosterEntry[]) =>
      validateRoster(roster(3000, [entry({ unitId: 'lord', isGeneral: true }), ...entries]), synth)
        .filter((v) => v.rule === 'magic-items-unique')
    expect(unique([entry({ unitId: 'rune-hero' })])).toHaveLength(0)
    expect(unique([entry({ unitId: 'rune-hero' }), entry({ unitId: 'hero', magicItemIds: ['sword'] })])).toHaveLength(1)
    expect(unique([entry({ unitId: 'rune-hero' }), entry({ unitId: 'rune-hero' })])).toHaveLength(1)
    // One character is one user, even when he also buys his own master rune.
    expect(unique([entry({ unitId: 'rune-hero', magicItemIds: ['sword'] })])).toHaveLength(0)
  })
})

describe('OLD-69 — page limits on the shipped special characters', () => {
  const ros = (armyId: string, entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId, pointsLimit: 5000, entries })
  const itemRules = (armyId: string, entries: RosterEntry[]) =>
    rules(validateRoster(ros(armyId, entries), getArmy(armyId)!)).filter((r) => r.startsWith('magic-items'))
  const empGen = entry({ id: 'g', unitId: 'emp-general', isGeneral: true })

  // Imperio p.72: Boris "tiene dos objetos mágicos", the Runefang and the Talisman.
  it('Boris may buy nothing beyond his two items', () => {
    expect(itemRules('empire', [empGen, entry({ unitId: 'emp-boris-todbringer' })])).toEqual([])
    expect(itemRules('empire', [empGen, entry({ unitId: 'emp-boris-todbringer', magicItemIds: ['mi-jade-amulet'] })]))
      .toEqual(['magic-items-count', 'magic-items-not-allowed'])
  })

  // Imperio p.69: Ludwig may carry the Sword of Justice and no other magic item.
  it('Ludwig takes the Sword of Justice and nothing else, a banner as BSB included', () => {
    expect(itemRules('empire', [empGen, entry({ unitId: 'emp-ludwig', magicItemIds: ['mi-sword-of-justice'] })])).toEqual([])
    expect(itemRules('empire', [empGen, entry({ unitId: 'emp-ludwig', magicItemIds: ['mi-jade-amulet'] })]))
      .toEqual(['magic-items-not-allowed'])
    const banner = getArmy('empire')!.magicItems.find((i) => i.category === 'banner' && !i.special)!.id
    const vs = validateRoster(ros('empire', [empGen, entry({ unitId: 'emp-ludwig', isBSB: true, magicItemIds: [banner] })]), getArmy('empire')!)
    expect(rules(vs).filter((r) => r.startsWith('magic-items'))).toEqual(['magic-items-not-allowed'])
    expect(vs.find((v) => v.rule === 'magic-items-not-allowed')!.message).toMatch(
      /^Ludwig Schwartzhelm: may only take Sword of Justice; .+ is not allowed\.$/,
    )
  })

  // Lizardmen p.85: one magic item, always the Piranha Blade (not a pool card).
  it('Itzi-Bitzi may buy no magic item', () => {
    const lz = entry({ id: 'g', unitId: 'lz-slann', isGeneral: true })
    expect(itemRules('lizardmen', [lz, entry({ unitId: 'lz-itzi-bitzi', magicItemIds: ['mi-dispel-scroll'] })]))
      .toEqual(['magic-items-count', 'magic-items-not-allowed'])
  })

  // Skaven p.70: up to three items, two of them the Staff and the Liber.
  it('Skrolk has one free pick, not two', () => {
    const sk = (ids: string[]) => itemRules('skaven', [entry({ unitId: 'sk-skrolk', isGeneral: true, magicItemIds: ids })])
    expect(sk(['mi-dispel-scroll'])).toEqual([])
    expect(sk(['mi-dispel-scroll', 'mi-power-scroll'])).toEqual(['magic-items-count'])
  })

  // Enanos p.84 and p.92: Kragg's three runic items fill his three slots.
  it('a bare Kragg is clean, one bought rune is over his three items', () => {
    const dwGen = entry({ id: 'g', unitId: 'dw-general', isGeneral: true })
    expect(itemRules('dwarfs', [dwGen, entry({ unitId: 'dw-kragg-the-grim' })])).toEqual([])
    expect(itemRules('dwarfs', [dwGen, entry({ unitId: 'dw-kragg-the-grim', magicItemIds: ['mi-rune-of-luck'] })]))
      .toEqual(['magic-items-count'])
  })
})

// Enanos p.24, Law 4 (Runas Celosas): no master rune may be used more than once.
describe('OLD-69 — master runes on rune groups are unique in the army', () => {
  const dwarfs = getArmy('dwarfs')!
  const unique = (entries: RosterEntry[]) =>
    validateRoster({ id: 'r', name: 't', armyId: 'dwarfs', pointsLimit: 5000, entries }, dwarfs)
      .filter((v) => v.rule === 'magic-items-unique')
  const kazador = entry({ id: 'k', unitId: 'dw-king-kazador', isGeneral: true })

  it('Kazador alone raises nothing', () => {
    expect(unique([kazador])).toEqual([])
  })

  it('Kazador and a lord who buys the Master Rune of Death raise one finding', () => {
    const vs = unique([kazador, entry({ unitId: 'dw-general', magicItemIds: ['mi-master-rune-of-death'] })])
    expect(vs).toHaveLength(1)
    expect(vs[0].severity).toBe('error')
    expect(vs[0].message).toContain('Master Rune of Death')
  })

  it('Kazador and Kragg both bear the Master Rune of Adamant: one finding', () => {
    const vs = unique([kazador, entry({ unitId: 'dw-kragg-the-grim' })])
    expect(vs).toHaveLength(1)
    expect(vs[0].message).toContain('Master Rune of Adamant')
  })
})

// OLD-71: Paladines del Caos p.16, "Si un ejército incluye a Archaon éste será su General".
describe('OLD-71 — a character who must be the General (must-be-general)', () => {
  const warlord: UnitProfile = {
    id: 'warlord', name: 'Warlord', nameEs: 'Caudillo', role: 'character', pointsPerModel: 200,
    isCharacter: true, characterRank: 'lord', canBeGeneral: true, mustBeGeneral: true,
  }
  const withWarlord: Army = { ...army, units: [...army.units, warlord] }
  const found = (entries: RosterEntry[], lang: 'en' | 'es' = 'en') =>
    validateRoster(roster(0, entries), withWarlord, lang).filter((v) => v.rule === 'must-be-general')

  it('is an error on his entry while another character is the General', () => {
    const vs = found([entry({ unitId: 'lord', isGeneral: true }), entry({ id: 'w', unitId: 'warlord' })])
    expect(vs).toHaveLength(1)
    expect(vs[0].severity).toBe('error')
    expect(vs[0].entryId).toBe('w')
  })

  it('is raised too when nobody is the General (beside no-general)', () => {
    const vs = validateRoster(roster(0, [entry({ id: 'w', unitId: 'warlord' })]), withWarlord)
    expect(rules(vs)).toEqual(expect.arrayContaining(['no-general', 'must-be-general']))
  })

  it('says nothing when he is the General, or not in the army', () => {
    expect(found([entry({ unitId: 'warlord', isGeneral: true })])).toEqual([])
    expect(found([entry({ unitId: 'lord', isGeneral: true })])).toEqual([])
  })

  it('reads in English and Spanish', () => {
    const entries = [entry({ unitId: 'lord', isGeneral: true }), entry({ unitId: 'warlord' })]
    expect(found(entries, 'en')[0].message).toBe('Warlord: must be the army General.')
    expect(found(entries, 'es')[0].message).toBe('Caudillo: debe ser el General del ejército.')
  })

  it('Archaon must be the General; Mazdamundi stays optional (owner decision)', () => {
    const chaos = getArmy('chaos')!
    const chaosFound = (entries: RosterEntry[]) =>
      validateRoster({ id: 'r', name: 't', armyId: 'chaos', pointsLimit: 0, entries }, chaos)
        .filter((v) => v.rule === 'must-be-general')
    expect(chaosFound([entry({ unitId: 'ch-lord', isGeneral: true }), entry({ id: 'a', unitId: 'ch-archaon' })])
      .map((v) => v.entryId)).toEqual(['a'])
    expect(chaosFound([entry({ unitId: 'ch-archaon', isGeneral: true })])).toEqual([])
    const lz = getArmy('lizardmen')!
    const lzVs = validateRoster(
      { id: 'r', name: 't', armyId: 'lizardmen', pointsLimit: 0, entries: [
        entry({ unitId: 'lz-slann', isGeneral: true }), entry({ unitId: 'lz-lord-mazdamundi' }),
      ] },
      lz,
    )
    expect(rules(lzVs)).not.toContain('must-be-general')
  })
})

// OLD-71: Altos Elfos p.94, "Imrik siempre monta un Dragón".
describe('OLD-71 — a character who must ride a mount (mount-required)', () => {
  const rider: UnitProfile = {
    id: 'rider', name: 'Dragon Rider', nameEs: 'Jinete de Dragón', role: 'character', pointsPerModel: 100,
    isCharacter: true, characterRank: 'lord', mountRequired: true,
    mounts: [
      { id: 'drake', name: 'Drake', nameEs: 'Draco', points: 50 },
      { id: 'wyvern', name: 'Wyvern', nameEs: 'Guiverno', points: 80 },
    ],
  }
  const withRider: Army = { ...army, units: [...army.units, rider] }
  const found = (e: RosterEntry, lang: 'en' | 'es' = 'en') =>
    validateRoster(roster(0, [e]), withRider, lang).filter((v) => v.rule === 'mount-required')

  it('warns on an entry with no mount (a roster saved before the rule)', () => {
    const vs = found(entry({ id: 'x', unitId: 'rider' }))
    expect(vs).toHaveLength(1)
    expect(vs[0].severity).toBe('warning')
    expect(vs[0].entryId).toBe('x')
  })

  it('warns on a mount id the unit does not offer, without throwing', () => {
    expect(found(entry({ unitId: 'rider', mountId: 'gone' }))).toHaveLength(1)
  })

  it('says nothing once he rides one of his mounts', () => {
    expect(found(entry({ unitId: 'rider', mountId: 'wyvern' }))).toEqual([])
  })

  it('names his mounts in English and Spanish', () => {
    expect(found(entry({ unitId: 'rider' }), 'en')[0].message).toBe(
      'Dragon Rider: must ride Drake / Wyvern; choose a mount.',
    )
    expect(found(entry({ unitId: 'rider' }), 'es')[0].message).toBe(
      'Jinete de Dragón: debe montar Draco / Guiverno; elige una montura.',
    )
  })

  it('Imrik on foot is flagged, on a dragon he is not', () => {
    const he = getArmy('high-elves')!
    const imrik = (mountId?: string) =>
      validateRoster(
        { id: 'r', name: 't', armyId: 'high-elves', pointsLimit: 0, entries: [entry({ unitId: 'he-imrik', isGeneral: true, mountId })] },
        he,
      ).filter((v) => v.rule === 'mount-required')
    expect(imrik()).toHaveLength(1)
    expect(imrik('mount-dragon')).toEqual([])
    expect(imrik('mount-emperor-dragon')).toEqual([])
  })

  it('Egrimm on foot is flagged, on Baudros he is not (Paladines del Caos p.32)', () => {
    const chaos = getArmy('chaos')!
    const egrimm = (mountId?: string) =>
      validateRoster(
        { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 0, entries: [entry({ unitId: 'ch-egrimm', isGeneral: true, mountId })] },
        chaos,
      ).filter((v) => v.rule === 'mount-required')
    expect(egrimm()).toHaveLength(1)
    expect(egrimm('mount-baudros')).toEqual([])
  })
})
