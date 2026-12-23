import { describe, expect, it } from 'vitest'
import { ARMIES, getArmy } from '../data/armies'
import type { Roster, RosterEntry } from '../data/types'
import { duplicateEntry, toggleFixed, toggleMagicItem } from '../state/rosterOps'
import { exportRosterText } from './exportText'
import { entryPoints, findUnit } from './points'
import { validateRoster } from './validate'

/**
 * Enanos p.81: a Dwarf special character may leave his own items at home and carry
 * others in their place. Only the Dwarfs (owner ruling, 2026-12-22).
 */
const dwarfs = getArmy('dwarfs')!
const entry = (unitId: string, over: Partial<RosterEntry> = {}): RosterEntry => ({
  id: unitId, unitId, size: 1, optionIds: [], magicItemIds: [], ...over,
})
const roster = (...entries: RosterEntry[]): Roster => ({ id: 'r', name: 'r', armyId: 'dwarfs', pointsLimit: 0, entries })
const points = (r: Roster) => entryPoints(r.entries[0], dwarfs, r.entries)
const magic = (r: Roster) => validateRoster(r, dwarfs).map((v) => v.rule).filter((x) => x.startsWith('magic-items'))

describe('Dwarf special characters may leave their items at home', () => {
  const kazador = roster(entry('dw-king-kazador'))
  const out = (r: Roster, id: string) => toggleFixed(r, r.entries[0].id, id, dwarfs)

  it('starts with everything, and each item left out takes its points with it', () => {
    const own = findUnit(dwarfs, 'dw-king-kazador')!.pointsPerModel
    expect(points(kazador)).toBe(own + 170 + 100 + 50)
    expect(points(out(kazador, 'weapon-runes'))).toBe(own + 100 + 50)
    expect(out(out(kazador, 'weapon-runes'), 'weapon-runes')).toEqual(kazador)
  })

  it('frees the slot, and the category, for another item', () => {
    const sword = dwarfs.magicItems.find((i) => i.category === 'weapon' && i.points > 0 && !i.special)!.id
    const swap = (r: Roster) => toggleMagicItem(r, r.entries[0].id, sword, dwarfs)
    expect(magic(kazador)).toEqual([])
    expect(magic(swap(kazador)).length).toBeGreaterThan(0)
    expect(magic(swap(out(kazador, 'weapon-runes')))).toEqual([])
  })

  it('works for a magic item as for runes, and his own item can be put back', () => {
    const gotrek = roster(entry('dw-gotrek'))
    const without = toggleMagicItem(gotrek, 'dw-gotrek', 'mi-axe-of-gotrek', dwarfs)
    expect(without.entries[0].leftOutIds).toEqual(['mi-axe-of-gotrek'])
    expect(points(without)).toBeLessThan(points(gotrek))
    expect(toggleMagicItem(without, 'dw-gotrek', 'mi-axe-of-gotrek', dwarfs)).toEqual(gotrek)
  })

  it('a master rune left out is free for someone else', () => {
    const both = (r: Roster) => magic({ ...r, entries: [...r.entries, entry('dw-kragg-the-grim')] })
    expect(both(kazador)).toContain('magic-items-unique') // both have the Master Rune of Adamant
    expect(both(out(kazador, 'defence-runes'))).not.toContain('magic-items-unique')
  })

  it('is gone from the printed list', () => {
    expect(exportRosterText(kazador, dwarfs)).toContain('Weapon Runes (Hammer of Karak Azul)')
    expect(exportRosterText(out(kazador, 'weapon-runes'), dwarfs)).not.toContain('Weapon Runes (Hammer of Karak Azul)')
  })

  it('a copy does not share the list with the original', () => {
    const copy = duplicateEntry(out(kazador, 'weapon-runes'), 'dw-king-kazador')
    expect(copy.entries[1].leftOutIds).toEqual(['weapon-runes'])
    expect(copy.entries[1].leftOutIds).not.toBe(copy.entries[0].leftOutIds)
  })

  it('no other army can', () => {
    const optional = ARMIES.filter((a) => a.units.some((u) => u.fixedItemsOptional)).map((a) => a.id)
    expect(optional).toEqual(['dwarfs'])
    const empire = getArmy('empire')!
    const fixed = empire.units.find((u) => u.fixedMagicItems?.length)!
    const r = { ...roster(entry(fixed.id)), armyId: 'empire' }
    expect(toggleMagicItem(r, fixed.id, fixed.fixedMagicItems![0].id, empire)).toBe(r)
  })
})
