import { describe, it, expect } from 'vitest'
import {
  carriedMagicItems,
  countedOptionCount,
  countedOptionPoints,
  effectiveStatLine,
  flatOptionPoints,
  entryPoints,
  findUnit,

  isFixedMagicItem,
  listedUnitPoints,
  mountPoints,
  optionPointsPerModel,
  unitOptionCost,
} from './points'
import { getArmy } from '../data/armies'
import { addEntry, createRoster } from '../state/rosterOps'
import { exportRosterText } from './exportText'
import { STANDARD_5E_COMPOSITION, type Army, type RosterEntry, type UnitProfile } from '../data/types'

const empire = getArmy('empire')!
const bretonnia = getArmy('bretonnia')!
const orcs = getArmy('orcs-and-goblins')!
const undead = getArmy('undead')!

const mk = (over: Partial<RosterEntry> & { unitId: string }): RosterEntry => ({
  id: 'e',
  size: 1,
  optionIds: [],
  magicItemIds: [],
  ...over,
})

describe('fixed magic items and fixed extras (OLD-63)', () => {
  // Imperio p.67-68: Karl Franz 110, +100 Hammer of Sigmar, +75 Silver Seal,
  // both mandatory, plus one magic item of the player's choice.
  const karlFranz = empire.units.find((u) => u.id === 'emp-karl-franz')!

  it('charges Karl Franz his two fixed items even when the entry picked none', () => {
    expect(entryPoints(mk({ unitId: 'emp-karl-franz' }), empire, [])).toBe(285)
  })

  it('charges the Hammer once when an old saved roster already ticked it', () => {
    expect(entryPoints(mk({ unitId: 'emp-karl-franz', magicItemIds: ['mi-hammer-of-sigmar'] }), empire, [])).toBe(285)
  })

  it('adds a picked item on top of the fixed ones', () => {
    expect(entryPoints(mk({ unitId: 'emp-karl-franz', magicItemIds: ['mi-sword-of-justice'] }), empire, [])).toBe(335)
  })

  it('lists Karl Franz at his full price in the unit picker', () => {
    expect(listedUnitPoints(karlFranz, empire)).toBe(285)
  })

  it('lists fixed items first, then picked ones, each once, dropping unknown ids', () => {
    const carried = carriedMagicItems(
      mk({ unitId: 'emp-karl-franz', magicItemIds: ['mi-sword-of-justice', 'mi-silver-seal', 'mi-gone'] }),
      karlFranz,
      empire,
    )
    expect(carried.map((c) => [c.item.id, c.fixed, c.points])).toEqual([
      ['mi-hammer-of-sigmar', true, 100],
      ['mi-silver-seal', true, 75],
      ['mi-sword-of-justice', false, 50],
    ])
    expect(isFixedMagicItem(karlFranz, 'mi-hammer-of-sigmar')).toBe(true)
    expect(isFixedMagicItem(karlFranz, 'mi-sword-of-justice')).toBe(false)
  })

  describe('a synthetic character with an override, an included item and an extra', () => {
    const synth: Army = {
      id: 'synth',
      name: 'Synth',
      composition: STANDARD_5E_COMPOSITION,
      magicItems: [
        { id: 'A', name: 'Item A', category: 'weapon', points: 50 },
        { id: 'B', name: 'Item B', category: 'talisman', points: 30 },
        { id: 'C', name: 'Item C', category: 'enchanted', points: 15 },
      ],
      units: [
        {
          id: 'hero',
          name: 'Hero',
          role: 'character',
          pointsPerModel: 100,
          isCharacter: true,
          characterRank: 'lord',
          fixedMagicItems: [{ id: 'A', points: 25 }, { id: 'B', included: true }],
          fixedExtras: [{ id: 'x', name: 'X', points: 40 }],
        },
      ],
    }
    const hero = synth.units[0]

    it('prices the override, adds 0 for the included item, and charges the extra', () => {
      // 100 + A at its page price 25 (card says 50) + B included (0) + X 40.
      expect(entryPoints(mk({ unitId: 'hero' }), synth, [])).toBe(165)

      expect(listedUnitPoints(hero, synth)).toBe(165)
      const carried = carriedMagicItems(mk({ unitId: 'hero' }), hero, synth)
      expect(carried.map((c) => [c.item.id, c.points, c.included])).toEqual([
        ['A', 25, false],
        ['B', 0, true],
      ])
    })

    it('still charges a picked item at its card price', () => {
      expect(entryPoints(mk({ unitId: 'hero', magicItemIds: ['C', 'B'] }), synth, [])).toBe(180)
    })
  })
})

describe('entryPoints — flat vs per-model options', () => {
  it('never multiplies a single-model entry by size — only regiments have a size', () => {
    // `size` is meaningless on a character: the editor offers no size control and
    // defaultSize() returns 1. But a hand-edited or corrupted stored roster can
    // carry any number, and before this guard it silently multiplied the whole
    // kit (an Orc Big Boss at size 3 with shield + light armour billed 225 instead
    // of 75). Points must not scale with a field the character does not use.
    const one = mk({ unitId: 'og-bigboss-orc', size: 1, optionIds: ['shield', 'light-armour'] })
    const three = mk({ unitId: 'og-bigboss-orc', size: 3, optionIds: ['shield', 'light-armour'] })
    expect(entryPoints(one, orcs, [])).toBe(75) // 72 base + shield 1 + light armour 2
    expect(entryPoints(three, orcs, [])).toBe(entryPoints(one, orcs, []))
  })

  it('multiplies per-model options by size but charges flat options once', () => {
    // Halberdiers base 7/model. Shield is per-model (+1); the standard and
    // musician are flat and each cost double an EQUIPPED rank-and-file model
    // (2×(7+1)=16).
    const entry = mk({ unitId: 'emp-halberdiers', size: 10, optionIds: ['shield', 'standard', 'musician'] })
    // 10*(7+1)=80  +standard 16 +musician 16 = 112
    expect(entryPoints(entry, empire, [])).toBe(112)
  })

  it('prices the standard and musician at double the unit base cost (4th/5th ed)', () => {
    // Halberdiers base 7/model, no equipment chosen → 2×7 = 14 each.
    const halberdiers = empire.units.find((u) => u.id === 'emp-halberdiers')!
    const cost = (id: string) =>
      unitOptionCost(halberdiers, halberdiers.options!.find((o) => o.id === id)!, [id])
    expect(cost('standard')).toBe(14)
    expect(cost('musician')).toBe(14)
  })

  it('counts the rank-and-file model’s equipment before doubling (FAQ 3.3/3.5)', () => {
    // "Include the cost of all of the equipment for a rank and file member of
    // the unit before doubling it for the cost of the standard bearer."
    // Halberdiers 7 + light armour 2 + shield 1 = 10/model → 20 per command model.
    const halberdiers = empire.units.find((u) => u.id === 'emp-halberdiers')!
    const standard = halberdiers.options!.find((o) => o.id === 'standard')!
    expect(unitOptionCost(halberdiers, standard, ['light-armour', 'shield', 'standard'])).toBe(20)

    const bare = mk({ unitId: 'emp-halberdiers', size: 10, optionIds: ['standard'] })
    const equipped = mk({
      unitId: 'emp-halberdiers',
      size: 10,
      optionIds: ['light-armour', 'shield', 'standard'],
    })
    // 10 models × 3 pts of kit = 30, plus 6 more on the standard bearer.
    expect(entryPoints(equipped, empire, []) - entryPoints(bare, empire, [])).toBe(36)
  })

  it('command group (standard + musician, no champion) is auto-added to regiments', () => {
    const halberdiers = empire.units.find((u) => u.id === 'emp-halberdiers')!
    const optionIds = (halberdiers.options ?? []).map((o) => o.id)
    expect(optionIds).toEqual(expect.arrayContaining(['standard', 'musician']))
    // 4th/5th ed has no unit-champion option — only paladin/hero/commander characters.
    expect(optionIds).not.toContain('champion')
  })

  it('does not add a command group to characters or war machines', () => {
    const general = empire.units.find((u) => u.id === 'emp-general')!
    const cannon = empire.units.find((u) => u.id === 'emp-great-cannon')!
    const ids = (u: typeof general) => (u.options ?? []).map((o) => o.id)
    expect(ids(general)).not.toContain('standard')
    expect(ids(cannon)).not.toContain('musician')
  })
})

describe('entryPoints — a chariot is never doubled', () => {
  // Magia printed 42: "el valor del estandarte deberá añadirse al del carruaje,
  // pero el valor del carruaje NO deberá duplicarse." A chariot carries its
  // standard itself, so it gets no command group to pay double for. This book
  // rule outranks FAQ §5.1.4, which prices a chariot standard bearer at double
  // the whole chariot. See CITATIONS.md — Magic-standard caps.
  it('offers a chariot no standard bearer or musician to buy', () => {
    for (const chariot of [...orcs.units, ...undead.units].filter((u) => u.role === 'chariot')) {
      const ids = (chariot.options ?? []).map((o) => o.id)
      expect(ids).not.toContain('standard')
      expect(ids).not.toContain('musician')
    }
  })

  it('adds only the banner’s own points to a chariot carrying a magic standard', () => {
    const bare = mk({ unitId: 'og-orc-boar-chariot', size: 1 })
    const withBanner = mk({ unitId: 'og-orc-boar-chariot', size: 1, magicStandardId: 'mi-banner-of-war' })
    expect(entryPoints(bare, orcs, [])).toBe(81)
    expect(entryPoints(withBanner, orcs, []) - 81).toBe(25)
  })
})

describe('entryPoints — unit magic standard', () => {
  it('adds the chosen magic standard points to a regiment total', () => {
    // Halberdiers base 7/model × 10 = 70; + Banner of War (25) = 95.
    const withBanner = mk({ unitId: 'emp-halberdiers', size: 10, magicStandardId: 'mi-banner-of-war' })
    const plain = mk({ unitId: 'emp-halberdiers', size: 10 })
    expect(entryPoints(withBanner, empire, []) - entryPoints(plain, empire, [])).toBe(25)
  })

  it('ignores an unknown magic standard id', () => {
    const bad = mk({ unitId: 'emp-halberdiers', size: 10, magicStandardId: 'nope' })
    expect(entryPoints(bad, empire, [])).toBe(entryPoints(mk({ unitId: 'emp-halberdiers', size: 10 }), empire, []))
  })
})

describe('entryPoints — character mounts', () => {
  const general = findUnit(bretonnia, 'br-general')!

  it('mountPoints returns the chosen mount cost, 0 when none/unknown', () => {
    expect(mountPoints(general, undefined)).toBe(0)
    expect(mountPoints(general, 'mount-warhorse')).toBe(3)
    expect(mountPoints(general, 'mount-dragon')).toBe(450)
    expect(mountPoints(general, 'nope')).toBe(0)
  })

  it('adds the mount cost to the character total', () => {
    // General base 100; +450 Dragon mount = 550.
    const onDragon = mk({ unitId: 'br-general', mountId: 'mount-dragon' })
    expect(entryPoints(onDragon, bretonnia, [])).toBe(550)
    // On foot is unchanged.
    expect(entryPoints(mk({ unitId: 'br-general' }), bretonnia, [])).toBe(100)
  })

  it('ignores a mountId the unit does not offer', () => {
    const damsel = mk({ unitId: 'br-wizard', mountId: 'mount-dragon' }) // Damsel only offers warhorse/pegasus
    expect(entryPoints(damsel, bretonnia, [])).toBe(56)
  })
})

// OLD-8 — chariot mounts with their own selectable options (O&G book p.88).
describe('entryPoints — chariot mounts with nested options (Orcs & Goblins)', () => {
  const orcs = getArmy('orcs-and-goblins')!

  it('adds the base chariot cost like any other mount', () => {
    // Orc Warboss 110 + Orc Boar Chariot 81 = 191.
    const entry = mk({ unitId: 'og-warboss-orc', mountId: 'mount-boar-chariot' })
    expect(entryPoints(entry, orcs, [])).toBe(191)
  })

  it('adds flat mount options once (extra crewmen)', () => {
    // 110 + 81 + 7.5 (3rd crewman) = 198.5
    const entry = mk({
      unitId: 'og-warboss-orc',
      mountId: 'mount-boar-chariot',
      optionIds: ['mount-boar-chariot-crew3'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(198.5)
  })

  it('prices perCrewman options by the current crew count (2 base crew)', () => {
    // Shields at 1/crewman × 2 crew = +2.
    const entry = mk({
      unitId: 'og-warboss-orc',
      mountId: 'mount-boar-chariot',
      optionIds: ['mount-boar-chariot-shields'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(193)
  })

  it('perCrewman options scale with 3 crew', () => {
    // 110 + 81 + 7.5 (3rd crewman) + 3×1 (shields) = 201.5
    const entry = mk({
      unitId: 'og-warboss-orc',
      mountId: 'mount-boar-chariot',
      optionIds: ['mount-boar-chariot-crew3', 'mount-boar-chariot-shields'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(201.5)
  })

  it('perCrewman options scale with 4 crew (chariot = 81 + 15 + 4 = 100)', () => {
    // Both extra crew (2×7.5=15) + shields (4×1=4): 110 + 100 = 210.
    const entry = mk({
      unitId: 'og-warboss-orc',
      mountId: 'mount-boar-chariot',
      optionIds: ['mount-boar-chariot-crew3', 'mount-boar-chariot-crew4', 'mount-boar-chariot-shields'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(210)
  })

  it('adds scythed wheels as a flat +20', () => {
    const entry = mk({
      unitId: 'og-warboss-orc',
      mountId: 'mount-boar-chariot',
      optionIds: ['mount-boar-chariot-scythes'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(211)
  })

  it('wolf chariot: 3rd Giant Wolf and half-point perCrewman costs', () => {
    // Goblin Warboss 50 + 65 + 4 (3rd wolf) = 119.
    const withWolf = mk({
      unitId: 'og-warboss-goblin',
      mountId: 'mount-wolf-chariot',
      optionIds: ['mount-wolf-chariot-wolf3'],
    })
    expect(entryPoints(withWolf, orcs, [])).toBe(119)
    // 50 + 65 + 2×3.5 (crew) + 4×0.5 (shields) + 4×0.5 (bows) = 126.
    const loaded = mk({
      unitId: 'og-warboss-goblin',
      mountId: 'mount-wolf-chariot',
      optionIds: [
        'mount-wolf-chariot-crew3',
        'mount-wolf-chariot-crew4',
        'mount-wolf-chariot-shields',
        'mount-wolf-chariot-bows',
      ],
    })
    expect(entryPoints(loaded, orcs, [])).toBe(126)
  })

  it('stale mount-option ids contribute 0 when the mount is deselected or changed', () => {
    // On foot: chariot options no longer apply — base cost only.
    const onFoot = mk({
      unitId: 'og-warboss-orc',
      optionIds: ['mount-boar-chariot-crew3', 'mount-boar-chariot-shields', 'mount-boar-chariot-scythes'],
    })
    expect(entryPoints(onFoot, orcs, [])).toBe(110)
    // On a different mount: same — only the War Boar's 8 pts are added.
    const onBoar = mk({
      unitId: 'og-warboss-orc',
      mountId: 'mount-war-boar',
      optionIds: ['mount-boar-chariot-crew3', 'mount-boar-chariot-shields'],
    })
    expect(entryPoints(onBoar, orcs, [])).toBe(118)
  })

  it('never multiplies mount options by unit size', () => {
    // Defensive: an (artificial) size > 1 on a character changes nothing at all
    // — not the mount options, and since entryPoints only multiplies regiments,
    // not the base cost either. 110 + 81 (chariot) + 20 (scythes) + 2×1
    // (shields, 2 crew) = 213, whatever `size` says.
    const at = (size: number) =>
      entryPoints(
        mk({
          unitId: 'og-warboss-orc',
          size,
          mountId: 'mount-boar-chariot',
          optionIds: ['mount-boar-chariot-scythes', 'mount-boar-chariot-shields'],
        }),
        orcs, [],
      )
    expect(at(1)).toBe(213)
    expect(at(3)).toBe(213)
  })
})

// OLD-23 — the standalone chariot war-machine entries (bought as their own
// roster entry, not ridden as a character mount) get the same upgrades as
// ORC_BOAR_CHARIOT_MOUNT / GOBLIN_WOLF_CHARIOT_MOUNT, at the same points, but
// as plain flat `UnitProfile.options` — the previously free-text-only costs
// (extra crew, crew shields/bows, extra draft beast, scythed wheels) are now
// real, priced, selectable options.
describe('entryPoints — standalone chariot units with priced options (OLD-23)', () => {
  const orcs = getArmy('orcs-and-goblins')!

  it('Orc Boar Chariot: base cost only with no options selected', () => {
    const entry = mk({ unitId: 'og-orc-boar-chariot' })
    expect(entryPoints(entry, orcs, [])).toBe(81)
  })

  it('Orc Boar Chariot: extra crewmen are flat +7.5 each', () => {
    const entry = mk({ unitId: 'og-orc-boar-chariot', optionIds: ['og-orc-chariot-crew3'] })
    expect(entryPoints(entry, orcs, [])).toBe(88.5)
    const both = mk({
      unitId: 'og-orc-boar-chariot',
      optionIds: ['og-orc-chariot-crew3', 'og-orc-chariot-crew4'],
    })
    expect(entryPoints(both, orcs, [])).toBe(96)
  })

  it('Orc Boar Chariot: crew shields/short bows at the book rate (+1 each)', () => {
    const entry = mk({
      unitId: 'og-orc-boar-chariot',
      optionIds: ['og-orc-chariot-shields', 'og-orc-chariot-bows'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(85) // 81 + 2×1 (shields, 2 crew) + 2×1 (bows, 2 crew)
  })

  it('Orc Boar Chariot: scythed wheels are an optional flat +20 (not automatic)', () => {
    const withScythes = mk({ unitId: 'og-orc-boar-chariot', optionIds: ['og-orc-chariot-scythes'] })
    expect(entryPoints(withScythes, orcs, [])).toBe(101) // 81 + 20
    const without = mk({ unitId: 'og-orc-boar-chariot' })
    expect(entryPoints(without, orcs, [])).toBe(81)
  })

  it('Orc Boar Chariot: never multiplied by size (a chariot is 1 model)', () => {
    const at = (size: number) =>
      entryPoints(mk({ unitId: 'og-orc-boar-chariot', size, optionIds: ['og-orc-chariot-scythes'] }), orcs, [])
    expect(at(1)).toBe(101)
    expect(at(3)).toBe(101)
  })

  it('Goblin Wolf Chariot: base cost, extra crew and 3rd Giant Wolf', () => {
    const base = mk({ unitId: 'og-goblin-wolf-chariot' })
    expect(entryPoints(base, orcs, [])).toBe(65)
    const loaded = mk({
      unitId: 'og-goblin-wolf-chariot',
      optionIds: ['og-goblin-chariot-crew3', 'og-goblin-chariot-crew4', 'og-goblin-chariot-wolf3'],
    })
    // 65 + 3.5 + 3.5 + 4 = 76
    expect(entryPoints(loaded, orcs, [])).toBe(76)
  })

  it('Goblin Wolf Chariot: crew shields/short bows at half a point each', () => {
    const entry = mk({
      unitId: 'og-goblin-wolf-chariot',
      optionIds: ['og-goblin-chariot-shields', 'og-goblin-chariot-bows'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(67) // 65 + 2×0.5 (shields, 2 crew) + 2×0.5 (bows, 2 crew)
  })

  it('Goblin Wolf Chariot: scythed wheels are an optional flat +20', () => {
    const entry = mk({ unitId: 'og-goblin-wolf-chariot', optionIds: ['og-goblin-chariot-scythes'] })
    expect(entryPoints(entry, orcs, [])).toBe(85) // 65 + 20
  })

  it('every upgrade combined matches the sum of the book values', () => {
    // 81 + 7.5 + 7.5 + 4×1 (shields, 4 crew) + 4×1 (bows, 4 crew) + 20 = 124
    const entry = mk({
      unitId: 'og-orc-boar-chariot',
      optionIds: [
        'og-orc-chariot-crew3',
        'og-orc-chariot-crew4',
        'og-orc-chariot-shields',
        'og-orc-chariot-bows',
        'og-orc-chariot-scythes',
      ],
    })
    expect(entryPoints(entry, orcs, [])).toBe(124)
  })
})

describe('effectiveStatLine — option statLine replacement (OLD-12)', () => {
  // Synthetic wizard whose level options carry full replacement profiles, like
  // the O&G shamans (book p.81: each level has its own row).
  const base = { M: 4, WS: 3, BS: 3, S: 3, T: 5, W: 1, I: 3, A: 1, Ld: 7 }
  const l2 = { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 2, I: 3, A: 1, Ld: 7 }
  const l3 = { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 3, I: 4, A: 2, Ld: 7 }
  const wizard: UnitProfile = {
    id: 'test-shaman',
    name: 'Test Shaman',
    role: 'character',
    pointsPerModel: 57,
    statLine: base,
    isCharacter: true,
    characterRank: 'wizard1',
    options: [
      { id: 'wizard-l2', name: 'Wizard Level 2', pointsPerModel: 61, magicItemSlotsDelta: 1, statLine: l2 },
      { id: 'wizard-l3', name: 'Wizard Level 3', pointsPerModel: 154, magicItemSlotsDelta: 2, statLine: l3 },
      { id: 'shield', name: 'Shield', pointsPerModel: 1 },
    ],
  }

  it('returns the base statLine when no option is selected', () => {
    expect(effectiveStatLine(wizard, [])).toEqual(base)
  })

  it('returns the base statLine when only options without a statLine are selected', () => {
    expect(effectiveStatLine(wizard, ['shield'])).toEqual(base)
  })

  it('replaces the whole profile when an option carrying a statLine is selected', () => {
    expect(effectiveStatLine(wizard, ['wizard-l2'])).toEqual(l2)
    expect(effectiveStatLine(wizard, ['shield', 'wizard-l3'])).toEqual(l3)
  })

  it('the last-selected option with a statLine wins', () => {
    expect(effectiveStatLine(wizard, ['wizard-l2', 'wizard-l3'])).toEqual(l3)
    expect(effectiveStatLine(wizard, ['wizard-l3', 'wizard-l2'])).toEqual(l2)
  })

  it('ignores stale option ids that do not exist on the unit', () => {
    expect(effectiveStatLine(wizard, ['mount-boar-chariot-crew3', 'nope'])).toEqual(base)
    expect(effectiveStatLine(wizard, ['nope', 'wizard-l2'])).toEqual(l2)
  })

  it('returns undefined for a unit without a base statLine and no replacing option', () => {
    const noStats: UnitProfile = { id: 'x', name: 'X', role: 'regiment', pointsPerModel: 5 }
    expect(effectiveStatLine(noStats, [])).toBeUndefined()
  })
})

// OLD-35 — the standalone O&G chariots' crew shields and short bows are priced
// "por tripulante" (book p.88: +1 pt/crewman on the Boar Chariot, +0.5 on the
// Wolf Chariot), and the crew is not fixed — two extra crewmen may be bought.
// `UnitProfile.baseCrew` + `perCrewman` now make the unit resolver scale those
// costs with the crew actually bought, exactly as the mount resolver does.
describe('OLD-35 — perCrewman unit options scale with the crew bought', () => {
  const orcs = getArmy('orcs-and-goblins')!

  it('Orc Boar Chariot: shields cost 1 per crewman, including bought crew', () => {
    // 81 + 7.5 (3rd crewman) + 3×1 (shields, 3 crew) = 91.5
    const entry = mk({
      unitId: 'og-orc-boar-chariot',
      optionIds: ['og-orc-chariot-crew3', 'og-orc-chariot-shields'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(91.5)
  })

  it('Goblin Wolf Chariot: shields cost 0.5 per crewman at full crew', () => {
    // 65 + 3.5 + 3.5 (crew 3 & 4) + 4×0.5 (shields, 4 crew) = 74
    const entry = mk({
      unitId: 'og-goblin-wolf-chariot',
      optionIds: ['og-goblin-chariot-crew3', 'og-goblin-chariot-crew4', 'og-goblin-chariot-shields'],
    })
    expect(entryPoints(entry, orcs, [])).toBe(74)
  })

  it('a perCrewman option is charged once per entry, never multiplied by size', () => {
    // A chariot is always 1 model, but a corrupted stored roster can carry any
    // size. The crew multiplier must not be multiplied again.
    const at = (size: number) =>
      entryPoints(mk({ unitId: 'og-orc-boar-chariot', size, optionIds: ['og-orc-chariot-shields'] }), orcs, [])
    expect(at(1)).toBe(83) // 81 + 2×1
    expect(at(4)).toBe(83)
  })

  it('unitOptionCost reports the per-crewman total the UI shows', () => {
    const chariot = findUnit(orcs, 'og-orc-boar-chariot')!
    const shields = chariot.options!.find((o) => o.id === 'og-orc-chariot-shields')!
    expect(unitOptionCost(chariot, shields, [])).toBe(2) // 2 base crew × 1
    expect(unitOptionCost(chariot, shields, ['og-orc-chariot-crew3'])).toBe(3)
    expect(unitOptionCost(chariot, shields, ['og-orc-chariot-crew3', 'og-orc-chariot-crew4'])).toBe(4)
  })

  // The cross-check that pins the two resolvers together: the same chariot,
  // same crew, same kit, must cost the same whether it is its own roster entry
  // or a character's mount (net of the character's own points).
  it('a standalone chariot and the same chariot as a character mount price identically', () => {
    const cases = [
      {
        rider: 'og-warboss-orc',
        unitId: 'og-orc-boar-chariot',
        mountId: 'mount-boar-chariot',
        unitOpts: ['og-orc-chariot-crew3', 'og-orc-chariot-crew4', 'og-orc-chariot-shields', 'og-orc-chariot-bows', 'og-orc-chariot-scythes'],
        mountOpts: ['mount-boar-chariot-crew3', 'mount-boar-chariot-crew4', 'mount-boar-chariot-shields', 'mount-boar-chariot-bows', 'mount-boar-chariot-scythes'],
      },
      {
        rider: 'og-warboss-orc',
        unitId: 'og-orc-boar-chariot',
        mountId: 'mount-boar-chariot',
        unitOpts: ['og-orc-chariot-crew3', 'og-orc-chariot-shields'],
        mountOpts: ['mount-boar-chariot-crew3', 'mount-boar-chariot-shields'],
      },
      {
        rider: 'og-warboss-goblin',
        unitId: 'og-goblin-wolf-chariot',
        mountId: 'mount-wolf-chariot',
        unitOpts: ['og-goblin-chariot-crew3', 'og-goblin-chariot-crew4', 'og-goblin-chariot-shields', 'og-goblin-chariot-bows'],
        mountOpts: ['mount-wolf-chariot-crew3', 'mount-wolf-chariot-crew4', 'mount-wolf-chariot-shields', 'mount-wolf-chariot-bows'],
      },
      {
        rider: 'og-warboss-goblin',
        unitId: 'og-goblin-wolf-chariot',
        mountId: 'mount-wolf-chariot',
        unitOpts: ['og-goblin-chariot-wolf3', 'og-goblin-chariot-bows', 'og-goblin-chariot-scythes'],
        mountOpts: ['mount-wolf-chariot-wolf3', 'mount-wolf-chariot-bows', 'mount-wolf-chariot-scythes'],
      },
    ]
    for (const c of cases) {
      const standalone = entryPoints(mk({ unitId: c.unitId, optionIds: c.unitOpts }), orcs, [])
      const riderAlone = entryPoints(mk({ unitId: c.rider }), orcs, [])
      const mounted = entryPoints(mk({ unitId: c.rider, mountId: c.mountId, optionIds: c.mountOpts }), orcs, [])
      expect(mounted - riderAlone).toBe(standalone)
    }
  })
})

// OLD-63 — a counted option is bought N times (Orion's hunting hounds, +5 per
// hound, "tantos como se desee", Elfos Silvanos p.71) and priced once per entry.
describe('counted options (OLD-63)', () => {
  const synth: Army = {
    id: 'synth',
    name: 'Synth',
    composition: STANDARD_5E_COMPOSITION,
    magicItems: [],
    units: [
      {
        id: 'hunter',
        name: 'Hunter',
        role: 'character',
        pointsPerModel: 100,
        isCharacter: true,
        characterRank: 'lord',
        options: [
          { id: 'hounds', name: 'Hounds', pointsPerModel: 5, counted: true },
          { id: 'guards', name: 'Guards', pointsPerModel: 10, counted: true, maxCount: 2 },
          { id: 'shield', name: 'Shield', pointsPerModel: 3 },
        ],
      },
    ],
  }
  const hunter = synth.units[0]
  const hounds = hunter.options![0]
  const guards = hunter.options![1]
  const withCounts = (optionCounts: Record<string, number>, over: Partial<RosterEntry> = {}) =>
    mk({ unitId: 'hunter', optionCounts, ...over })

  it('charges pointsPerModel × N once per entry', () => {
    expect(entryPoints(withCounts({ hounds: 4 }), synth, [])).toBe(120)
    expect(countedOptionPoints(hunter, withCounts({ hounds: 4, guards: 1 }))).toBe(30)
    expect(entryPoints(withCounts({ hounds: 4, guards: 1 }, { optionIds: ['shield'] }), synth, [])).toBe(133)
  })

  it('charges nothing for an entry with no counts (saved rosters before OLD-63)', () => {
    expect(entryPoints(mk({ unitId: 'hunter' }), synth, [])).toBe(100)
    expect(countedOptionPoints(hunter, mk({ unitId: 'hunter' }))).toBe(0)
  })

  it('reads a negative, fractional, non-finite or non-number count safely', () => {
    expect(countedOptionCount(hounds, withCounts({ hounds: -3 }))).toBe(0)
    expect(countedOptionCount(hounds, withCounts({ hounds: 2.7 }))).toBe(2)
    expect(countedOptionCount(hounds, withCounts({ hounds: NaN }))).toBe(0)
    expect(countedOptionCount(hounds, withCounts({ hounds: Infinity }))).toBe(0)
    expect(countedOptionCount(hounds, withCounts({ hounds: '4' as unknown as number }))).toBe(0)
    expect(entryPoints(withCounts({ hounds: 2.7 }), synth, [])).toBe(110)
  })

  it('caps a stored count at maxCount', () => {
    expect(countedOptionCount(guards, withCounts({ guards: 9 }))).toBe(2)
    expect(entryPoints(withCounts({ guards: 9 }), synth, [])).toBe(120)
  })

  it('ignores a count for an option the unit lacks, or for a plain toggle option', () => {
    expect(entryPoints(withCounts({ ghost: 7, shield: 3 }), synth, [])).toBe(100)
  })

  it('never prices a counted option through optionIds', () => {
    expect(optionPointsPerModel(hunter, ['hounds', 'guards'])).toBe(0)
    expect(flatOptionPoints(hunter, ['hounds', 'guards'])).toBe(0)
    expect(entryPoints(mk({ unitId: 'hunter', optionIds: ['hounds'] }), synth, [])).toBe(100)
  })

  it('prices Orion with four hounds at 470 (Elfos Silvanos p.70-71: 450 + 4 × 5)', () => {
    const woodElves = getArmy('wood-elves')!
    expect(entryPoints(mk({ unitId: 'we-orion', optionCounts: { 'hunting-hounds': 4 } }), woodElves, [])).toBe(470)
  })
})

describe('entryPoints — optional Battle Standard Bearer surcharge (OLD-64)', () => {
  // Ludwig Schwartzhelm: "+50 pts to act as Battle Standard Bearer" (his own
  // specialRules line) — charged only when the entry is toggled isBSB.
  it('adds Ludwig’s +50 only while he is toggled BSB', () => {
    const base = entryPoints(mk({ unitId: 'emp-ludwig' }), empire, [])
    expect(base).toBe(70)
    expect(entryPoints(mk({ unitId: 'emp-ludwig', isBSB: true }), empire, [])).toBe(120)
    expect(entryPoints(mk({ unitId: 'emp-ludwig', isBSB: false }), empire, [])).toBe(70)
  })

  it('reads the surcharge off the unit data, not a hard-coded id', () => {
    const ludwig = findUnit(empire, 'emp-ludwig')!
    expect(ludwig.bsbPoints).toBe(50)
  })

  it('charges nothing extra for a dedicated BSB unit (cost baked into its profile)', () => {
    const plain = entryPoints(mk({ unitId: 'emp-battle-standard' }), empire, [])
    expect(entryPoints(mk({ unitId: 'emp-battle-standard', isBSB: true }), empire, [])).toBe(plain)
  })

  it('charges nothing extra for a character with no documented BSB cost', () => {
    const dow = getArmy('dogs-of-war')!
    const plain = entryPoints(mk({ unitId: 'dow-paymaster' }), dow, [])
    expect(entryPoints(mk({ unitId: 'dow-paymaster', isBSB: true }), dow, [])).toBe(plain)
  })

  it('has no bsb option, so the +50 is charged once and only by the toggle (reconciled OLD-64)', () => {
    const ludwig = findUnit(empire, 'emp-ludwig')!
    expect((ludwig.options ?? []).some((o) => o.id === 'bsb')).toBe(false)
    expect(listedUnitPoints(ludwig, empire)).toBe(70)
    expect(entryPoints(mk({ unitId: 'emp-ludwig', optionIds: ['bsb'], isBSB: true }), empire, [])).toBe(120)
  })
})

// OLD-70, Norsca PDF 32 and 35: Sturmjarl's page prices the Gift of Loki and the
// Runes at 100 and 30, the item cards at 50 and 75. Ticking the card-price option
// moves the locked rows to the card prices, and the option itself costs nothing,
// so the total is the same 441 as before the rows followed the option.
describe('Sturmjarl card prices (OLD-70)', () => {
  const norse = getArmy('norse')!
  const sturmjarl = norse.units.find((u) => u.id === 'no-sturmjarl')!
  const rows = (optionIds: string[]) =>
    carriedMagicItems(mk({ unitId: 'no-sturmjarl', optionIds }), sturmjarl, norse).map((c) => [c.item.id, c.points])

  it('shows the page prices by default and the card prices when the option is ticked', () => {
    expect(rows([])).toEqual([['mi-gift-of-loki', 100], ['mi-norse-runes', 30]])
    expect(rows(['card-prices'])).toEqual([['mi-gift-of-loki', 50], ['mi-norse-runes', 75]])
  })

  it('keeps the totals: 446 by page prices, 441 by card prices, the option itself free', () => {
    expect(entryPoints(mk({ unitId: 'no-sturmjarl' }), norse, [])).toBe(446)
    expect(entryPoints(mk({ unitId: 'no-sturmjarl', optionIds: ['card-prices'] }), norse, [])).toBe(441)
    expect(unitOptionCost(sturmjarl, sturmjarl.options!.find((o) => o.id === 'card-prices')!, ['card-prices'])).toBe(0)
  })

  it('lists him at the page price in the unit picker', () => {
    expect(listedUnitPoints(sturmjarl, norse)).toBe(446)
  })
})

// OLD-71: Altos Elfos p.94, "Imrik siempre monta un Dragón". addEntry seats him
// on the Dragon (+450), so the picker must list what adding him costs.
describe('a required mount in the listed price (OLD-71)', () => {
  const he = getArmy('high-elves')!
  const imrik = he.units.find((u) => u.id === 'he-imrik')!

  it('lists Imrik at 275 + the Dragon 450 = 725', () => {
    expect(listedUnitPoints(imrik, he)).toBe(725)
  })

  it('prices an Imrik added through addEntry at the listed 725, and the export names his dragon', () => {
    const r = addEntry(createRoster('high-elves', 'R', 3000, 'r1'), imrik, 'e1')
    expect(entryPoints(r.entries[0], he, r.entries)).toBe(725)
    expect(entryPoints(r.entries[0], he, r.entries)).toBe(listedUnitPoints(imrik, he))
    expect(exportRosterText(r, he)).toContain('+ Dragon (+450 pts)')
  })

  // Paladines del Caos p.32: "Egrimm monta sobre el Dragón Baudros".
  it('lists Egrimm at 521 + Baudros 625 = 1146 and adds him on the dragon', () => {
    const chaos = getArmy('chaos')!
    const egrimm = chaos.units.find((u) => u.id === 'ch-egrimm')!
    expect(listedUnitPoints(egrimm, chaos)).toBe(1146)
    const r = addEntry(createRoster('chaos', 'R', 3000, 'r1'), egrimm, 'e1')
    expect(r.entries[0].mountId).toBe('mount-baudros')
    expect(entryPoints(r.entries[0], chaos, r.entries)).toBe(1146)
  })

  it('leaves a character with an optional mount listed on foot', () => {
    const prince = he.units.find((u) => u.id === 'he-general')!
    expect(listedUnitPoints(prince, he)).toBe(prince.pointsPerModel)
  })
})

describe('OLD-76: a unit officer carries the unit kit at the unit price', () => {
  // Reino del Caos printed p.104: the Marauders' officer "debe estar armado y
  // equipado exactamente igual que su unidad (por el mismo coste)", +21 points.
  const unit: UnitProfile = {
    id: 'u', name: 'Marauders', role: 'regiment', pointsPerModel: 12,
    statLine: { M: 4, WS: 4, BS: 3, S: 4, T: 3, W: 1, I: 4, A: 2, Ld: 7 },
    options: [
      { id: 'two-hand', name: 'Two-handed weapons', pointsPerModel: 2 },
      { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 },
      { id: 'standard', name: 'Standard Bearer', pointsPerModel: 0, timesModelCost: 2, flat: true },
      { id: 'officer', name: 'Officer', pointsPerModel: 21, flat: true, withUnitKit: true },
      { id: 'officer-chaos-armour', name: 'Officer chaos armour', pointsPerModel: 10, flat: true, requiresOptionId: 'officer' },
    ],
  }
  const opt = (id: string) => unit.options!.find((o) => o.id === id)!

  it('costs its own price with no kit bought', () => {
    expect(unitOptionCost(unit, opt('officer'), ['officer'])).toBe(21)
  })

  it('adds the per-model kit the unit buys', () => {
    expect(unitOptionCost(unit, opt('officer'), ['officer', 'two-hand', 'light-armour'])).toBe(25)
  })

  it('leaves out per-entry options: the standard and its own armour', () => {
    const ids = ['officer', 'officer-chaos-armour', 'standard', 'two-hand']
    expect(unitOptionCost(unit, opt('officer'), ids)).toBe(23)
    // ...and the officer does not leak into the standard bearer's doubled price.
    expect(unitOptionCost(unit, opt('standard'), ids)).toBe(28)
  })

  it('is charged once, whatever the unit size', () => {
    const army: Army = { id: 'x', name: 'X', composition: STANDARD_5E_COMPOSITION, units: [unit], magicItems: [] }
    const entry = mk({ unitId: 'u', size: 10, optionIds: ['two-hand', 'officer', 'officer-chaos-armour'] })
    // 10 × 14 = 140, officer 21 + 2 = 23, its Chaos armour 10.
    expect(entryPoints(entry, army, [])).toBe(173)
  })
})
