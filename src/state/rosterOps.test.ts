import { describe, it, expect } from 'vitest'
import {
  addEntry,
  createRoster,
  duplicateEntry,
  entryActions,
  moveEntry,
  removeEntry,
  restoreEntry,
  selectLore,
  selectMagicStandard,
  selectMount,
  selectWizardLevel,
  setGeneral,
  setOptionCount,
  toggleBSB,
  toggleCompanionMagicItem,
  toggleMagicItem,
  toggleOption,
  updateEntry,
} from './rosterOps'
import { deleteRoster, upsertRoster } from './storage'
import { getArmy } from '../data/armies'
import type { Army, Roster, UnitProfile } from '../data/types'

const empire = getArmy('empire')!
const halberdiers = empire.units.find((u) => u.id === 'emp-halberdiers')!
const general = empire.units.find((u) => u.id === 'emp-general')!
const wizard = empire.units.find((u) => u.id === 'emp-wizard')!
const knights = empire.units.find((u) => u.id === 'emp-white-wolf-knights')! // may carry a magic standard

describe('rosterOps', () => {
  it('creates an empty roster with a default name', () => {
    const r = createRoster('empire', '  ', 2000, 'r1')
    expect(r).toMatchObject({ id: 'r1', armyId: 'empire', pointsLimit: 2000, name: 'Untitled Army', entries: [] })
  })

  it('adds an entry at the unit default size (regiment min size)', () => {
    const r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    expect(r.entries).toHaveLength(1)
    expect(r.entries[0]).toMatchObject({ id: 'e1', unitId: 'emp-halberdiers', size: 5 })
  })

  it('adds a single-model character at size 1', () => {
    const r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'e1')
    expect(r.entries[0].size).toBe(1)
  })

  it('removes an entry', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    r = addEntry(r, general, 'e2')
    r = removeEntry(r, 'e1')
    expect(r.entries.map((e) => e.id)).toEqual(['e2'])
  })

  it('updates an entry (size)', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    r = updateEntry(r, 'e1', { size: 25 })
    expect(r.entries[0].size).toBe(25)
  })

  it('toggles equipment options on and off', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    r = toggleOption(r, 'e1', 'shield')
    expect(r.entries[0].optionIds).toContain('shield')
    r = toggleOption(r, 'e1', 'shield')
    expect(r.entries[0].optionIds).not.toContain('shield')
  })

  it('toggles magic items', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'e1')
    r = toggleMagicItem(r, 'e1', 'mi-sword-of-strength', empire)
    expect(r.entries[0].magicItemIds).toEqual(['mi-sword-of-strength'])
  })

  it("never toggles a magic item the character's own page fixes (OLD-63)", () => {
    const karlFranz = empire.units.find((u) => u.id === 'emp-karl-franz')!
    const r = addEntry(createRoster('empire', 'A', 1000, 'r1'), karlFranz, 'e1')
    expect(toggleMagicItem(r, 'e1', 'mi-hammer-of-sigmar', empire)).toBe(r)
    // An old saved roster that ticked the Hammer by hand cannot untick it either.
    const old = updateEntry(r, 'e1', { magicItemIds: ['mi-hammer-of-sigmar'] })
    expect(toggleMagicItem(old, 'e1', 'mi-hammer-of-sigmar', empire)).toBe(old)
    // His free pick still toggles.
    expect(toggleMagicItem(r, 'e1', 'mi-sword-of-justice', empire).entries[0].magicItemIds).toEqual([
      'mi-sword-of-justice',
    ])
  })

  // OLD-69: Imperio p.72, Boris carries his two page items and no other.
  it('never adds an item the page forbids, but still removes a saved one', () => {
    const boris = empire.units.find((u) => u.id === 'emp-boris-todbringer')!
    const r = addEntry(createRoster('empire', 'A', 1000, 'r1'), boris, 'e1')
    expect(toggleMagicItem(r, 'e1', 'mi-jade-amulet', empire)).toBe(r)
    const saved = updateEntry(r, 'e1', { magicItemIds: ['mi-jade-amulet'] })
    expect(toggleMagicItem(saved, 'e1', 'mi-jade-amulet', empire).entries[0].magicItemIds).toEqual([])
    // Ludwig's allow-listed sword still toggles.
    const ludwig = empire.units.find((u) => u.id === 'emp-ludwig')!
    const l = addEntry(createRoster('empire', 'A', 1000, 'r1'), ludwig, 'e1')
    expect(toggleMagicItem(l, 'e1', 'mi-sword-of-justice', empire).entries[0].magicItemIds).toEqual(['mi-sword-of-justice'])
  })

  it('setGeneral marks exactly one entry as general', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'e1')
    r = addEntry(r, halberdiers, 'e2')
    r = setGeneral(r, 'e1')
    expect(r.entries.filter((e) => e.isGeneral).map((e) => e.id)).toEqual(['e1'])
    r = setGeneral(r, 'e2')
    expect(r.entries.filter((e) => e.isGeneral).map((e) => e.id)).toEqual(['e2'])
  })

  it('selectMount sets and clears the mount (mutually exclusive)', () => {
    const bret = getArmy('bretonnia')!
    const brGeneral = bret.units.find((u) => u.id === 'br-general')!
    let r = addEntry(createRoster('bretonnia', 'A', 2000, 'r1'), brGeneral, 'e1')
    r = selectMount(r, 'e1', bret, 'mount-pegasus')
    expect(r.entries[0].mountId).toBe('mount-pegasus')
    r = selectMount(r, 'e1', bret, 'mount-dragon') // replaces, never accumulates
    expect(r.entries[0].mountId).toBe('mount-dragon')
    r = selectMount(r, 'e1', bret, null)
    expect(r.entries[0].mountId).toBeUndefined()
  })

  // OLD-8: chariot mounts carry their own nested options — changing mounts
  // must drop the old mount's option selections (they would be stale).
  it('selectMount drops option ids that belong to a different mount', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const warboss = orcs.units.find((u) => u.id === 'og-warboss-orc')!
    let r = addEntry(createRoster('orcs-and-goblins', 'A', 2000, 'r1'), warboss, 'e1')
    r = selectMount(r, 'e1', orcs, 'mount-boar-chariot')
    r = toggleOption(r, 'e1', 'mount-boar-chariot-crew3')
    r = toggleOption(r, 'e1', 'mount-boar-chariot-shields')
    expect(r.entries[0].optionIds).toEqual(['mount-boar-chariot-crew3', 'mount-boar-chariot-shields'])
    // Switch to the War Boar: the chariot's options are dropped.
    r = selectMount(r, 'e1', orcs, 'mount-war-boar')
    expect(r.entries[0].optionIds).toEqual([])
    expect(r.entries[0].mountId).toBe('mount-war-boar')
  })

  it('selectMount(null) drops the dismounted chariot options too', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const warboss = orcs.units.find((u) => u.id === 'og-warboss-goblin')!
    let r = addEntry(createRoster('orcs-and-goblins', 'A', 2000, 'r1'), warboss, 'e1')
    r = selectMount(r, 'e1', orcs, 'mount-wolf-chariot')
    r = toggleOption(r, 'e1', 'mount-wolf-chariot-wolf3')
    r = selectMount(r, 'e1', orcs, null)
    expect(r.entries[0].optionIds).toEqual([])
    expect(r.entries[0].mountId).toBeUndefined()
  })

  it('selectMount keeps unit-own options when the mount changes', () => {
    // Chaos Lord: the Mark of Khorne is a unit option, not a mount option — it
    // must survive a mount change (the Juggernaut even requires it).
    const chaos = getArmy('chaos')!
    const lord = chaos.units.find((u) => u.id === 'ch-lord')!
    let r = addEntry(createRoster('chaos', 'A', 2000, 'r1'), lord, 'e1')
    r = toggleOption(r, 'e1', 'mark-khorne')
    r = selectMount(r, 'e1', chaos, 'mount-juggernaut')
    expect(r.entries[0].optionIds).toEqual(['mark-khorne'])
    r = selectMount(r, 'e1', chaos, 'mount-chaos-steed')
    expect(r.entries[0].optionIds).toEqual(['mark-khorne'])
  })

  it('selectWizardLevel keeps only one level option', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), wizard, 'e1')
    r = selectWizardLevel(r, 'e1', empire, 'wizard-l2')
    expect(r.entries[0].optionIds).toEqual(['wizard-l2'])
    r = selectWizardLevel(r, 'e1', empire, 'wizard-l4')
    expect(r.entries[0].optionIds).toEqual(['wizard-l4'])
    r = selectWizardLevel(r, 'e1', empire, null)
    expect(r.entries[0].optionIds).toEqual([])
  })

  it('duplicateEntry inserts a copy right after the original', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    r = addEntry(r, general, 'e2')
    r = duplicateEntry(r, 'e1', 'e1-copy')
    expect(r.entries.map((e) => e.id)).toEqual(['e1', 'e1-copy', 'e2'])
  })

  it('duplicateEntry copies size, options, mount and magic items', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    r = updateEntry(r, 'e1', { size: 18 })
    r = toggleOption(r, 'e1', 'shield')
    const copy = duplicateEntry(r, 'e1', 'e1-copy').entries[1]
    expect(copy).toMatchObject({ id: 'e1-copy', unitId: 'emp-halberdiers', size: 18, optionIds: ['shield'] })
  })

  it('duplicateEntry deep-copies arrays so the copy and original never alias', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'e1')
    r = toggleMagicItem(r, 'e1', 'mi-sword-of-strength', empire)
    r = duplicateEntry(r, 'e1', 'e1-copy')
    r = toggleMagicItem(r, 'e1-copy', 'mi-dispel-scroll', empire)
    // Original unchanged when the copy is edited.
    expect(r.entries[0].magicItemIds).toEqual(['mi-sword-of-strength'])
    expect(r.entries[1].magicItemIds).toEqual(['mi-sword-of-strength', 'mi-dispel-scroll'])
  })

  it('duplicateEntry never marks the copy as General', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'e1')
    r = setGeneral(r, 'e1')
    r = duplicateEntry(r, 'e1', 'e1-copy')
    expect(r.entries[0].isGeneral).toBe(true)
    expect(r.entries[1].isGeneral).toBe(false)
  })

  it('duplicateEntry is a no-op for a missing entry', () => {
    const r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'e1')
    expect(duplicateEntry(r, 'nope').entries).toHaveLength(1)
  })

  // The editor lists entries by section, so a move that only crossed another
  // section changed nothing on screen.
  it('moveEntry swaps with the nearest entry of the same section', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'c1')
    r = addEntry(r, halberdiers, 'r1')
    r = addEntry(r, wizard, 'c2')
    r = moveEntry(r, 'c2', -1, empire)
    expect(r.entries.map((e) => e.id)).toEqual(['c2', 'r1', 'c1'])
    r = moveEntry(r, 'c2', 1, empire)
    expect(r.entries.map((e) => e.id)).toEqual(['c1', 'r1', 'c2'])
  })

  it('moveEntry does nothing at the ends of a section or for a missing entry', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), halberdiers, 'r1')
    r = addEntry(r, general, 'c1')
    expect(moveEntry(r, 'c1', -1, empire)).toBe(r)
    expect(moveEntry(r, 'r1', 1, empire)).toBe(r)
    expect(moveEntry(r, 'nope', 1, empire)).toBe(r)
  })

  it('restoreEntry undoes a removal, in the same place and post', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'c1')
    r = setGeneral(addEntry(r, halberdiers, 'r1'), 'c1')
    const back = restoreEntry(removeEntry(r, 'c1'), r.entries[0], 'r1')
    expect(back.entries.map((e) => [e.id, Boolean(e.isGeneral)])).toEqual([['c1', true], ['r1', false]])
    expect(restoreEntry(r, r.entries[0], 'r1')).toBe(r)
  })

  it('restoreEntry keeps the place after another edit, and falls back to the end', () => {
    const r = ['a', 'b', 'c'].reduce((acc, id) => addEntry(acc, halberdiers, id), createRoster('empire', 'A', 1000, 'r1'))
    const edited = duplicateEntry(removeEntry(r, 'c'), 'a', 'a2')
    expect(restoreEntry(edited, r.entries[2], undefined).entries.map((e) => e.id)).toEqual(['a', 'a2', 'b', 'c'])
    const without = duplicateEntry(removeEntry(r, 'b'), 'a', 'a2')
    expect(restoreEntry(without, r.entries[1], 'c').entries.map((e) => e.id)).toEqual(['a', 'a2', 'b', 'c'])
    expect(restoreEntry(removeEntry(without, 'c'), r.entries[1], 'c').entries.map((e) => e.id)).toEqual(['a', 'a2', 'b'])
  })

  it('restoreEntry leaves a General named in the meantime in post', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'c1')
    r = setGeneral(addEntry(r, wizard, 'c2'), 'c1')
    const back = restoreEntry(setGeneral(removeEntry(r, 'c1'), 'c2'), r.entries[0], 'c2')
    expect(back.entries.filter((e) => e.isGeneral).map((e) => e.id)).toEqual(['c2'])
  })

  it('selectMagicStandard sets and clears the unit magic standard', () => {
    let r = addEntry(createRoster('empire', 'A', 2000, 'r1'), knights, 'e1')
    r = selectMagicStandard(r, 'e1', 'mi-banner-of-war')
    expect(r.entries[0].magicStandardId).toBe('mi-banner-of-war')
    r = selectMagicStandard(r, 'e1', null)
    expect(r.entries[0].magicStandardId).toBeUndefined()
  })

  it('removing the standard bearer clears the unit magic standard', () => {
    let r = addEntry(createRoster('empire', 'A', 2000, 'r1'), knights, 'e1')
    r = toggleOption(r, 'e1', 'standard')
    r = selectMagicStandard(r, 'e1', 'mi-banner-of-war')
    r = toggleOption(r, 'e1', 'standard') // drop the standard bearer
    expect(r.entries[0].optionIds).not.toContain('standard')
    expect(r.entries[0].magicStandardId).toBeUndefined()
  })

  it('toggling a non-standard option leaves the magic standard intact', () => {
    let r = addEntry(createRoster('empire', 'A', 2000, 'r1'), knights, 'e1')
    r = toggleOption(r, 'e1', 'standard')
    r = selectMagicStandard(r, 'e1', 'mi-banner-of-war')
    r = toggleOption(r, 'e1', 'musician')
    expect(r.entries[0].magicStandardId).toBe('mi-banner-of-war')
  })

  it('selectLore sets and clears the loreId on the target entry', () => {
    let r = addEntry(createRoster('empire', 'A', 2000, 'r1'), wizard, 'e1')
    r = selectLore(r, 'e1', 'battle')
    expect(r.entries[0].loreId).toBe('battle')
    r = selectLore(r, 'e1', null)
    expect(r.entries[0].loreId).toBeUndefined()
  })
})

describe('storage helpers (pure)', () => {
  it('upsertRoster inserts then replaces by id', () => {
    const a = createRoster('empire', 'A', 1000, 'r1')
    const b = createRoster('empire', 'B', 2000, 'r2')
    let list = upsertRoster([], a)
    list = upsertRoster(list, b)
    expect(list.map((r) => r.id)).toEqual(['r1', 'r2'])
    const a2 = { ...a, name: 'A2' }
    list = upsertRoster(list, a2)
    expect(list).toHaveLength(2)
    expect(list.find((r) => r.id === 'r1')!.name).toBe('A2')
  })

  it('deleteRoster removes by id', () => {
    const a = createRoster('empire', 'A', 1000, 'r1')
    const b = createRoster('empire', 'B', 2000, 'r2')
    const list = deleteRoster([a, b], 'r1')
    expect(list.map((r) => r.id)).toEqual(['r2'])
  })
})

// OLD-63 — counted options: an option bought N times, stored in optionCounts.
describe('setOptionCount (OLD-63)', () => {
  const hunter: UnitProfile = {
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
  }
  const synth: Army = { ...empire, units: [...empire.units, hunter] }
  const base = addEntry(createRoster('empire', 'A', 1000, 'r1'), hunter, 'e1')
  const counts = (r: Roster) => r.entries[0].optionCounts

  it('stores an integer count and replaces it on the next call', () => {
    let r = setOptionCount(base, 'e1', synth, 'hounds', 4)
    expect(counts(r)).toEqual({ hounds: 4 })
    r = setOptionCount(r, 'e1', synth, 'hounds', 6)
    expect(counts(r)).toEqual({ hounds: 6 })
    expect(r.entries[0].optionIds).toEqual([])
  })

  it('floors a fractional count and clamps at maxCount', () => {
    expect(counts(setOptionCount(base, 'e1', synth, 'hounds', 2.9))).toEqual({ hounds: 2 })
    expect(counts(setOptionCount(base, 'e1', synth, 'guards', 9))).toEqual({ guards: 2 })
  })

  it('removes the key at 0, and for a negative or non-finite count', () => {
    let r = setOptionCount(base, 'e1', synth, 'hounds', 3)
    r = setOptionCount(r, 'e1', synth, 'guards', 1)
    expect(counts(setOptionCount(r, 'e1', synth, 'hounds', 0))).toEqual({ guards: 1 })
    expect(counts(setOptionCount(r, 'e1', synth, 'hounds', -2))).toEqual({ guards: 1 })
    expect(counts(setOptionCount(r, 'e1', synth, 'hounds', NaN))).toEqual({ guards: 1 })
    expect(counts(setOptionCount(r, 'e1', synth, 'hounds', Infinity))).toEqual({ guards: 1 })
    // The last key gone: the entry is back to its pre-OLD-63 shape.
    const cleared = setOptionCount(setOptionCount(r, 'e1', synth, 'hounds', 0), 'e1', synth, 'guards', 0)
    expect('optionCounts' in cleared.entries[0]).toBe(false)
  })

  it('leaves the roster unchanged for an option that is not a counted option of the unit', () => {
    expect(setOptionCount(base, 'e1', synth, 'shield', 2)).toBe(base)
    expect(setOptionCount(base, 'e1', synth, 'ghost', 2)).toBe(base)
    expect(setOptionCount(base, 'nope', synth, 'hounds', 2)).toBe(base)
  })

  it('duplicateEntry clones optionCounts so the copy never aliases the original', () => {
    let r = setOptionCount(base, 'e1', synth, 'hounds', 3)
    r = duplicateEntry(r, 'e1', 'e1-copy')
    expect(r.entries[1].optionCounts).toEqual({ hounds: 3 })
    expect(r.entries[1].optionCounts).not.toBe(r.entries[0].optionCounts)
    r = setOptionCount(r, 'e1-copy', synth, 'hounds', 5)
    expect(r.entries[0].optionCounts).toEqual({ hounds: 3 })
    expect(r.entries[1].optionCounts).toEqual({ hounds: 5 })
  })

  it('entryActions.setOptionCount commits through the bound transform', () => {
    let r = base
    entryActions((fn) => { r = fn(r) }, synth, 'e1').setOptionCount('hounds', 4)
    expect(counts(r)).toEqual({ hounds: 4 })
  })
})

describe('toggleBSB (OLD-64)', () => {
  const ludwig = empire.units.find((u) => u.id === 'emp-ludwig')!

  it('toggles the entry in and out of acting as the Battle Standard Bearer', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), ludwig, 'e1')
    r = toggleBSB(r, 'e1')
    expect(r.entries[0].isBSB).toBe(true)
    r = toggleBSB(r, 'e1')
    expect(r.entries[0].isBSB).toBe(false)
  })

  it('keeps at most one toggled BSB: turning one on clears every other', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), ludwig, 'e1')
    r = addEntry(r, ludwig, 'e2')
    r = toggleBSB(r, 'e1')
    r = toggleBSB(r, 'e2')
    expect(r.entries.filter((e) => e.isBSB).map((e) => e.id)).toEqual(['e2'])
  })

  it('duplicateEntry never marks the copy as BSB', () => {
    let r = addEntry(createRoster('empire', 'A', 1000, 'r1'), ludwig, 'e1')
    r = toggleBSB(r, 'e1')
    r = duplicateEntry(r, 'e1', 'e1-copy')
    expect(r.entries[0].isBSB).toBe(true)
    expect(r.entries[1].isBSB).toBe(false)
  })
})

// OLD-71: Altos Elfos p.94, "Imrik siempre monta un Dragón". A required mount
// is chosen on add and can be changed but never dropped.
describe('a required mount (OLD-71)', () => {
  const he = getArmy('high-elves')!
  const imrik = he.units.find((u) => u.id === 'he-imrik')!

  it('addEntry seats Imrik on his first dragon', () => {
    const r = addEntry(createRoster('high-elves', 'A', 3000, 'r1'), imrik, 'e1')
    expect(r.entries[0].mountId).toBe('mount-dragon')
  })

  it('addEntry leaves an ordinary character on foot', () => {
    const r = addEntry(createRoster('empire', 'A', 1000, 'r1'), general, 'e1')
    expect(r.entries[0].mountId).toBeUndefined()
  })

  it('selectMount changes the dragon but will not put him on foot', () => {
    let r = addEntry(createRoster('high-elves', 'A', 3000, 'r1'), imrik, 'e1')
    r = selectMount(r, 'e1', he, 'mount-great-dragon')
    expect(r.entries[0].mountId).toBe('mount-great-dragon')
    expect(selectMount(r, 'e1', he, null)).toBe(r)
  })
})

// OLD-72: Orcos y Goblins p.91, "Niblit puede llevar un único objeto mágico".
describe("Grom's companion Niblit carries an item of his own (OLD-72)", () => {
  const og = getArmy('orcs-and-goblins')!
  const grom = og.units.find((u) => u.id === 'og-grom')!
  const SWORD = 'mi-sword-of-strength'
  const start = () => addEntry(createRoster('orcs-and-goblins', 'A', 3000, 'r1'), grom, 'e1')

  it('adds the item to the companion list and not to his own', () => {
    const r = toggleCompanionMagicItem(start(), 'e1', SWORD, og)
    expect(r.entries[0].companionMagicItemIds).toEqual([SWORD])
    expect(r.entries[0].magicItemIds).toEqual([])
  })

  it('toggles it off again and drops the key, back to the saved shape', () => {
    let r = toggleCompanionMagicItem(start(), 'e1', SWORD, og)
    r = toggleCompanionMagicItem(r, 'e1', SWORD, og)
    expect(r.entries[0]).not.toHaveProperty('companionMagicItemIds')
  })

  it('lets a second item in when the slot is full, as the character picker does (the Muster Check warns)', () => {
    let r = toggleCompanionMagicItem(start(), 'e1', SWORD, og)
    r = toggleCompanionMagicItem(r, 'e1', 'mi-jade-amulet', og)
    expect(r.entries[0].companionMagicItemIds).toEqual([SWORD, 'mi-jade-amulet'])
  })

  it('refuses an id outside the pool and a special-character item, but lets a stale one be dropped', () => {
    const r = start()
    expect(toggleCompanionMagicItem(r, 'e1', 'mi-nope', og)).toBe(r)
    const withSpecial = { ...og, magicItems: [...og.magicItems, { id: 'mi-special', name: 'Special', category: 'weapon' as const, points: 10, special: true }] }
    expect(toggleCompanionMagicItem(r, 'e1', 'mi-special', withSpecial)).toBe(r)
    const stale = updateEntry(r, 'e1', { companionMagicItemIds: ['mi-nope'] })
    expect(toggleCompanionMagicItem(stale, 'e1', 'mi-nope', og).entries[0]).not.toHaveProperty('companionMagicItemIds')
  })

  it('leaves a unit with no companion unchanged', () => {
    const gorbad = og.units.find((u) => u.id === 'og-gorbad')!
    const r = addEntry(createRoster('orcs-and-goblins', 'A', 3000, 'r1'), gorbad, 'e1')
    expect(toggleCompanionMagicItem(r, 'e1', SWORD, og)).toBe(r)
  })

  it('is bound by entryActions', () => {
    let r = start()
    const actions = entryActions((fn) => { r = fn(r) }, og, 'e1')
    actions.toggleCompanionMagicItem(SWORD)
    expect(r.entries[0].companionMagicItemIds).toEqual([SWORD])
  })

  it('duplicateEntry copies the list, not the reference', () => {
    let r = toggleCompanionMagicItem(start(), 'e1', SWORD, og)
    r = duplicateEntry(r, 'e1', 'e2')
    expect(r.entries[1].companionMagicItemIds).toEqual([SWORD])
    expect(r.entries[1].companionMagicItemIds).not.toBe(r.entries[0].companionMagicItemIds)
  })
})
