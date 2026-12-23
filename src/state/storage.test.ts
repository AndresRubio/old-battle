import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Roster, RosterEntry } from '../data/types'
import { deleteRoster, duplicateRoster, loadRosters, saveRosters, updateRoster, upsertRoster } from './storage'

const KEY = 'whfb5e.rosters.v1'

function entry(id: string, over: Partial<RosterEntry> = {}): RosterEntry {
  return { id, unitId: 'emp-halberdiers', size: 5, optionIds: [], magicItemIds: [], ...over }
}

function roster(id: string, over: Partial<Roster> = {}): Roster {
  return { id, name: `List ${id}`, armyId: 'empire', pointsLimit: 1000, entries: [], ...over }
}

/** Install a minimal in-memory localStorage (vitest runs in node, which has none). */
function stubStorage(store: Record<string, string> = {}) {
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v
    },
  })
  return store
}

/** Simulate an environment with no localStorage at all (jsdom always has one). */
function stubNoStorage() {
  vi.stubGlobal('localStorage', undefined)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('loadRosters', () => {
  it('returns [] when localStorage is unavailable', () => {
    stubNoStorage()
    expect(loadRosters().rosters).toEqual([])
  })

  it('returns [] when nothing is stored', () => {
    stubStorage()
    expect(loadRosters().rosters).toEqual([])
  })

  it('round-trips what saveRosters wrote', () => {
    stubStorage()
    const rosters = [roster('a', { entries: [entry('e1')] }), roster('b', { pointsLimit: 2000 })]
    saveRosters(rosters)
    expect(loadRosters().rosters).toEqual(rosters)
  })

  it('returns [] on corrupt JSON', () => {
    stubStorage({ [KEY]: '{not json' })
    expect(loadRosters().rosters).toEqual([])
  })

  it('returns [] when the stored value is not an array', () => {
    stubStorage({ [KEY]: '{"id":"a"}' })
    expect(loadRosters().rosters).toEqual([])
  })

  it('drops corrupt elements but keeps intact rosters', () => {
    stubStorage({
      [KEY]: JSON.stringify([roster('good'), null, { id: 'half' }, 'junk', roster('also-good')]),
    })
    expect(loadRosters().rosters.map((r) => r.id)).toEqual(['good', 'also-good'])
  })

  // One bad entry used to take the whole list with it, silently.
  it('keeps a list whose entries are partly corrupt, without the corrupt ones', () => {
    stubStorage({
      [KEY]: JSON.stringify([
        roster('has-null-entry', { entries: [entry('e1'), null as unknown as RosterEntry] }),
        roster('truncated-entry', { entries: [{ id: 'e1' } as RosterEntry] }),
        roster('bad-size', { entries: [entry('e1', { size: '5' as unknown as number }), entry('e2')] }),
        roster('intact', { entries: [entry('e1')] }),
      ]),
    })
    expect(loadRosters().rosters.map((r) => [r.id, r.entries.map((e) => e.id)])).toEqual([
      ['has-null-entry', ['e1']],
      ['truncated-entry', []],
      ['bad-size', ['e2']],
      ['intact', ['e1']],
    ])
  })

  it.each([
    ['corrupt JSON', '{not json'],
    ['a value that is not an array', '{"id":"a"}'],
    ['a corrupt list', JSON.stringify([roster('a'), null])],
    ['a corrupt entry', JSON.stringify([roster('a', { entries: [null as unknown as RosterEntry] })])],
  ])('reports %s and keeps a copy of the original text', (_, raw) => {
    const store = stubStorage({ [KEY]: raw })
    expect(loadRosters().damaged).toBe(true)
    expect(store[`${KEY}.damaged`]).toBe(raw)
  })

  it('keeps an earlier copy when a second text turns up damaged', () => {
    const store = stubStorage({ [KEY]: '{second', [`${KEY}.damaged`]: '{first' })
    loadRosters()
    loadRosters()
    expect(store).toEqual({ [KEY]: '{second', [`${KEY}.damaged`]: '{first', [`${KEY}.damaged.2`]: '{second' })
  })

  it('says so when there is no room for the copy', () => {
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k === KEY ? '{not json' : null),
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError')
      },
    })
    expect(loadRosters()).toEqual({ rosters: [], damaged: true, copied: false, unreadable: false })
  })

  it('says so when the browser refuses to read, instead of reporting no lists', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError')
      },
    })
    expect(loadRosters()).toEqual({ rosters: [], damaged: false, copied: false, unreadable: true })
  })

  it('says so too when the browser refuses access to localStorage itself', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(loadRosters()).toEqual({ rosters: [], damaged: false, copied: false, unreadable: true })
  })

  it('reports nothing and writes no copy when all is well', () => {
    const store = stubStorage({ [KEY]: JSON.stringify([roster('a', { entries: [entry('e1')] })]) })
    expect(loadRosters().damaged).toBe(false)
    expect(Object.keys(store)).toEqual([KEY])
  })
})

describe('saveRosters', () => {
  it('returns true on a successful write', () => {
    stubStorage()
    expect(saveRosters([roster('a')])).toBe(true)
  })

  it('returns false, logs, and leaves the store untouched when setItem throws (quota)', () => {
    const store: Record<string, string> = {}
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError')
      },
    })
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(saveRosters([roster('a')])).toBe(false)
    expect(err).toHaveBeenCalledWith(
      'Failed to save army lists to localStorage',
      expect.objectContaining({ name: 'QuotaExceededError' }),
    )
    expect(store).toEqual({})
  })

  it('returns false when localStorage is unavailable', () => {
    stubNoStorage()
    expect(saveRosters([roster('a')])).toBe(false)
  })
})

describe('upsertRoster / updateRoster / deleteRoster', () => {
  it('appends a new roster and replaces an existing one in place', () => {
    const list = upsertRoster([roster('a')], roster('b'))
    expect(list.map((r) => r.id)).toEqual(['a', 'b'])
    const updated = upsertRoster(list, roster('a', { name: 'Renamed' }))
    expect(updated.map((r) => r.name)).toEqual(['Renamed', 'List b'])
  })

  it('updateRoster applies fn to the stored version of the matching roster only', () => {
    const list = [roster('a'), roster('b')]
    const next = updateRoster(list, 'b', (prev) => ({ ...prev, pointsLimit: prev.pointsLimit + 500 }))
    expect(next.map((r) => r.pointsLimit)).toEqual([1000, 1500])
    expect(next[0]).toBe(list[0])
  })

  it('updateRoster is a no-op (same array) for an unknown id', () => {
    const list = [roster('a')]
    const fn = vi.fn((r: Roster) => r)
    expect(updateRoster(list, 'missing', fn)).toBe(list)
    expect(fn).not.toHaveBeenCalled()
  })

  it('sequential updateRoster calls compose (second sees the first edit)', () => {
    let list = [roster('a')]
    list = updateRoster(list, 'a', (prev) => ({ ...prev, name: 'First' }))
    list = updateRoster(list, 'a', (prev) => ({ ...prev, name: `${prev.name} Second` }))
    expect(list[0].name).toBe('First Second')
  })

  it('deleteRoster removes by id and leaves others untouched', () => {
    const list = [roster('a'), roster('b')]
    expect(deleteRoster(list, 'a').map((r) => r.id)).toEqual(['b'])
    expect(deleteRoster(list, 'missing')).toEqual(list)
  })
})

describe('duplicateRoster', () => {
  it('puts the copy right after the original, under its own id and name', () => {
    const next = duplicateRoster([roster('a'), roster('b')], 'a', 'Copy of List a', 'a2')
    expect(next.map((r) => [r.id, r.name])).toEqual([
      ['a', 'List a'],
      ['a2', 'Copy of List a'],
      ['b', 'List b'],
    ])
  })

  it('copies the army, the limit and every unit, the General and the led regiment included', () => {
    const entries = [entry('e1', { unitId: 'emp-general', isGeneral: true, leadsEntryId: 'e2' }), entry('e2', { size: 20 })]
    const original = roster('a', { armyId: 'dwarfs', pointsLimit: 2000, entries })
    const [, copy] = duplicateRoster([original], 'a', 'Copy', 'a2')
    expect(copy).toEqual({ ...original, id: 'a2', name: 'Copy' })
  })

  it('changes nothing for an unknown id', () => {
    const list = [roster('a')]
    expect(duplicateRoster(list, 'missing', 'Copy', 'x')).toEqual(list)
  })
})

// OLD-63 — counted options persist in optionCounts; a malformed value drops the
// entry like any other damage, and a missing one loads unchanged.
describe('loadRosters optionCounts (OLD-63)', () => {
  it('round-trips an entry with counts and still loads one without', () => {
    stubStorage()
    const rosters = [
      roster('a', { entries: [entry('e1', { unitId: 'we-orion', size: 1, optionCounts: { 'hunting-hounds': 4 } })] }),
      roster('b', { entries: [entry('e1')] }),
    ]
    saveRosters(rosters)
    expect(loadRosters().rosters).toEqual(rosters)
  })

  it('accepts an empty object and a zero or fractional count', () => {
    stubStorage({
      [KEY]: JSON.stringify([roster('ok', { entries: [entry('e1', { optionCounts: {} }), entry('e2', { optionCounts: { h: 0, g: 1.5 } })] })]),
    })
    expect(loadRosters().rosters.map((r) => r.id)).toEqual(['ok'])
  })

  it('drops an entry whose optionCounts is not an object of finite numbers >= 0', () => {
    const bad = (id: string, optionCounts: unknown) =>
      roster(id, { entries: [entry('e1', { optionCounts: optionCounts as Record<string, number> })] })
    stubStorage({
      [KEY]: JSON.stringify([
        bad('null', null),
        bad('array', [1, 2]),
        bad('string', 'four'),
        bad('number', 4),
        bad('negative', { h: -1 }),
        bad('string-value', { h: '4' }),
        // Infinity and NaN serialise to null.
        bad('non-finite', { h: Infinity }),
        roster('intact', { entries: [entry('e1', { optionCounts: { h: 4 } })] }),
      ]),
    })
    expect(loadRosters().rosters.map((r) => [r.id, r.entries.length])).toEqual([
      ['null', 0], ['array', 0], ['string', 0], ['number', 0], ['negative', 0], ['string-value', 0], ['non-finite', 0],
      ['intact', 1],
    ])
  })
})

// OLD-72 — Niblit's items persist in companionMagicItemIds; it is optional, so
// rosters saved before it existed load unchanged.
describe('loadRosters companionMagicItemIds (OLD-72)', () => {
  it('round-trips the companion list', () => {
    stubStorage()
    const rosters = [roster('a', { entries: [entry('e1', { unitId: 'og-grom', companionMagicItemIds: ['mi-sword-of-strength'] })] })]
    expect(saveRosters(rosters)).toBe(true)
    expect(loadRosters().rosters).toEqual(rosters)
  })

  it('loads an entry saved without the field', () => {
    stubStorage({ [KEY]: JSON.stringify([roster('old', { entries: [entry('e1')] })]) })
    const [r] = loadRosters().rosters
    expect(r.entries[0].companionMagicItemIds).toBeUndefined()
  })

  it('drops an entry whose companionMagicItemIds is not an array', () => {
    stubStorage({
      [KEY]: JSON.stringify([
        roster('bad', { entries: [entry('e1', { companionMagicItemIds: 'sword' as unknown as string[] })] }),
        roster('intact', { entries: [entry('e1', { companionMagicItemIds: [] })] }),
      ]),
    })
    expect(loadRosters().rosters.map((r) => [r.id, r.entries.length])).toEqual([['bad', 0], ['intact', 1]])
  })
})

// Added 2026-12-22: a champion's regiment, and the items a Dwarf special character leaves out.
describe('loadRosters leadsEntryId and leftOutIds', () => {
  it('keeps both, and loads lists saved before them', () => {
    stubStorage()
    const rosters = [roster('a', { entries: [entry('e1', { leadsEntryId: 'e2' }), entry('e2', { leftOutIds: ['weapon-runes'] }), entry('e3')] })]
    expect(saveRosters(rosters)).toBe(true)
    expect(loadRosters().rosters).toEqual(rosters)
  })

  it.each([{ leadsEntryId: 7 }, { leftOutIds: 'weapon-runes' }])('leaves out an entry with %j', (bad) => {
    stubStorage({ [KEY]: JSON.stringify([roster('a', { entries: [entry('e1', bad as never), entry('e2')] })]) })
    expect(loadRosters().rosters[0].entries.map((e) => e.id)).toEqual(['e2'])
  })
})
