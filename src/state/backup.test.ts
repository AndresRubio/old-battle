import { describe, expect, it } from 'vitest'
import type { Roster, RosterEntry } from '../data/types'
import { backupFileName, backupText, planRestore, readBackup } from './backup'

function entry(id: string, over: Partial<RosterEntry> = {}): RosterEntry {
  return { id, unitId: 'emp-halberdiers', size: 5, optionIds: [], magicItemIds: [], ...over }
}

function roster(id: string, over: Partial<Roster> = {}): Roster {
  return { id, name: `List ${id}`, armyId: 'empire', pointsLimit: 1000, entries: [], ...over }
}

const SAVED = new Date('2026-12-23T12:00:00.000Z')
const file = (over: object = {}) => JSON.stringify({ app: 'old-battle', version: 1, savedAt: SAVED.toISOString(), rosters: [roster('a')], ...over })

describe('backup file', () => {
  it('reads back what it wrote', () => {
    const rosters = [roster('a', { entries: [entry('e1', { leadsEntryId: 'e2' }), entry('e2')] }), roster('b')]
    expect(readBackup(backupText(rosters, SAVED))).toEqual({ rosters, savedAt: SAVED, damaged: false })
  })

  it('says which app and version wrote it', () => {
    expect(JSON.parse(backupText([], SAVED))).toEqual({ app: 'old-battle', version: 1, savedAt: '2026-12-23T12:00:00.000Z', rosters: [] })
  })

  it('is named after the day on the player’s own clock', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('old-battle-lists-2026-01-05.json')
  })

  it.each([
    ['text that is not JSON', 'hello'],
    ['an empty file', ''],
    ['JSON that is not an object', 'null'],
    ['a bare array of lists', JSON.stringify([roster('a')])],
    ['another app’s file', file({ app: 'other' })],
    ['a file without a version', file({ version: undefined })],
    ['a version that is not a whole number', file({ version: '1' })],
    ['a file whose lists are not an array', file({ rosters: {} })],
  ])('refuses %s', (_what, text) => {
    expect(readBackup(text)).toEqual({ problem: 'notBackup' })
  })

  it('refuses a file from a newer version, whatever it holds', () => {
    expect(readBackup(file({ version: 2, rosters: 'something new' }))).toEqual({ problem: 'newerBackup' })
  })

  it('says when the file holds no lists, and when none of them can be read', () => {
    expect(readBackup(file({ rosters: [] }))).toEqual({ problem: 'emptyBackup' })
    expect(readBackup(file({ rosters: [null, { id: 'a' }] }))).toEqual({ problem: 'damagedBackup' })
  })

  it('keeps what is readable of a damaged file', () => {
    const text = file({ rosters: [null, roster('a', { entries: [entry('e1'), { id: 'e2' } as RosterEntry] })] })
    expect(readBackup(text)).toEqual({ rosters: [roster('a', { entries: [entry('e1')] })], savedAt: SAVED, damaged: true })
  })

  it('does without a date it cannot read', () => {
    expect(readBackup(file({ savedAt: 'yesterday' }))).toMatchObject({ savedAt: undefined, damaged: false })
    expect(readBackup(file({ savedAt: null }))).toMatchObject({ savedAt: undefined, damaged: false })
  })
})

describe('planRestore', () => {
  let n = 0
  const plan = (mine: Roster[], incoming: Roster[]) =>
    planRestore(mine, incoming, { copyName: (name) => `${name} (from file)`, newId: () => `new-${++n}` }).map(
      ({ kind, roster: r }) => [kind, r.name] as const,
    )

  it('adds a list whose id is not here, as it is', () => {
    const incoming = roster('a', { entries: [entry('e1')] })
    expect(planRestore([roster('b')], [incoming], { copyName: String, newId: () => 'x' })).toEqual([{ kind: 'new', roster: incoming }])
  })

  it('skips a list that is identical', () => {
    expect(plan([roster('a', { entries: [entry('e1')] })], [roster('a', { entries: [entry('e1')] })])).toEqual([['same', 'List a']])
  })

  it('takes a field left undefined, or in another order, for the same list', () => {
    const mine = { entries: [entry('e1', { mountId: undefined })], pointsLimit: 1000, armyId: 'empire', name: 'List a', id: 'a' }
    expect(plan([mine], [roster('a', { entries: [entry('e1')] })])).toEqual([['same', 'List a']])
  })

  it.each([
    ['name', { name: 'Renamed' }],
    ['army', { armyId: 'dwarfs' }],
    ['limit', { pointsLimit: 1500 }],
    ['units', { entries: [entry('e1')] }],
  ])('adds a list with another %s as a copy, under a new id', (_what, over) => {
    const [item] = planRestore([roster('a')], [roster('a', over)], { copyName: (s) => `${s} (from file)`, newId: () => 'fresh' })
    expect(item).toEqual({ kind: 'copy', roster: { ...roster('a', over), id: 'fresh', name: `${roster('a', over).name} (from file)` } })
  })

  it('adds nothing the second time', () => {
    const incoming = [roster('a', { pointsLimit: 1500 }), roster('b'), roster('c')]
    const names = { copyName: (s: string) => `${s} (from file)`, newId: () => `new-${++n}` }
    const mine = [roster('a'), roster('b')]
    const first = planRestore(mine, incoming, names)
    expect(first.map((i) => i.kind)).toEqual(['copy', 'same', 'new'])
    const after = [...mine, ...first.filter((i) => i.kind !== 'same').map((i) => i.roster)]
    expect(planRestore(after, incoming, names).map((i) => i.kind)).toEqual(['same', 'same', 'same'])
  })

  it('never gives two lists the same id, even when the file does', () => {
    const items = planRestore([], [roster('a'), roster('a'), roster('a', { name: 'Other' })], { copyName: (s) => `${s} (from file)`, newId: () => 'fresh' })
    expect(items.map((i) => [i.kind, i.roster.id])).toEqual([['new', 'a'], ['same', 'a'], ['copy', 'fresh']])
  })
})
