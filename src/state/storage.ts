import type { Roster, RosterEntry } from '../data/types'

const STORAGE_KEY = 'whfb5e.rosters.v1'
const BACKUP_KEY = 'whfb5e.rosters.v1.damaged'

function hasStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined'
  } catch {
    return false
  }
}

/**
 * `RosterEntry.optionCounts` (OLD-63): absent on rosters saved before counted
 * options existed, otherwise a plain object of finite counts >= 0. Fractions
 * pass here; the engine floors them when it reads the count.
 */
function isOptionCounts(x: unknown): boolean {
  if (x === undefined) return true
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false
  return Object.values(x).every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)
}

function isEntry(x: unknown): x is RosterEntry {
  if (typeof x !== 'object' || x === null) return false
  const e = x as Record<string, unknown>
  return (
    typeof e.id === 'string' &&
    typeof e.unitId === 'string' &&
    typeof e.size === 'number' &&
    Array.isArray(e.optionIds) &&
    Array.isArray(e.magicItemIds) &&
    (e.companionMagicItemIds === undefined || Array.isArray(e.companionMagicItemIds)) &&
    (e.leadsEntryId === undefined || typeof e.leadsEntryId === 'string') &&
    (e.leftOutIds === undefined || Array.isArray(e.leftOutIds)) &&
    isOptionCounts(e.optionCounts)
  )
}

export interface LoadResult {
  rosters: Roster[]
  /** Something stored could not be read. */
  damaged: boolean
  /** The damaged original is safe in a copy, so saving may overwrite it. */
  copied: boolean
  /** The browser refused to hand over the stored text: lists may be there, unseen, so nothing may be saved over them. */
  unreadable: boolean
}

/**
 * One stored roster, checked. Guards app boot against a corrupt element (a
 * null, a truncated object, a mangled entry) crashing every screen: damaged
 * entries are left out, and a list without a readable header is undefined.
 */
function readRoster(x: unknown): Roster | undefined {
  if (typeof x !== 'object' || x === null) return undefined
  const r = x as Record<string, unknown>
  if (
    typeof r.id !== 'string' ||
    typeof r.name !== 'string' ||
    typeof r.armyId !== 'string' ||
    typeof r.pointsLimit !== 'number' ||
    !Array.isArray(r.entries)
  ) {
    return undefined
  }
  const roster = x as Roster
  return r.entries.every(isEntry) ? roster : { ...roster, entries: r.entries.filter(isEntry) }
}

/** Every readable list of a stored array; `damaged` when something in it was left out. */
export function readRosters(stored: unknown[]): { rosters: Roster[]; damaged: boolean } {
  const read = stored.map(readRoster)
  return { rosters: read.filter((r) => r !== undefined), damaged: read.some((r, i) => r !== stored[i]) }
}

/**
 * Copy the raw text aside, never over an earlier copy: BACKUP_KEY, then
 * BACKUP_KEY.2 and so on. The same text is kept once however often it loads.
 * Returns false when there is no room for it.
 */
function keepCopy(raw: string): boolean {
  try {
    for (let n = 1; ; n++) {
      const key = n === 1 ? BACKUP_KEY : `${BACKUP_KEY}.${n}`
      const kept = localStorage.getItem(key)
      if (kept === raw) return true
      if (kept === null) {
        localStorage.setItem(key, raw)
        return true
      }
    }
  } catch (err) {
    console.error('Failed to copy the damaged army lists aside', err)
    return false
  }
}

/**
 * Load all saved rosters, never throwing. The next save overwrites the stored
 * text, so when part of it is unreadable the original is copied aside first;
 * `copied` false means that failed and the caller must not save over it. Nor may
 * it when `unreadable`.
 */
export function loadRosters(): LoadResult {
  const none: LoadResult = { rosters: [], damaged: false, copied: false, unreadable: false }
  let raw: string | null
  try {
    // A browser that blocks storage throws here, on `localStorage` itself, so this
    // stays inside the try: `hasStorage` would take the refusal for "no lists".
    if (typeof localStorage === 'undefined') return none
    raw = localStorage.getItem(STORAGE_KEY)
  } catch (err) {
    console.error('Failed to read the saved army lists', err)
    return { ...none, unreadable: true }
  }
  if (!raw) return none

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    parsed = undefined
  }
  const { rosters, damaged } = Array.isArray(parsed) ? readRosters(parsed) : { rosters: [], damaged: true }
  return { rosters, damaged, copied: damaged && keepCopy(raw), unreadable: false }
}

/**
 * Persist all rosters. Returns false when the write failed (quota exhausted,
 * storage unavailable) so the UI can warn that edits won't survive a reload.
 */
export function saveRosters(rosters: Roster[]): boolean {
  if (!hasStorage()) return false
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rosters))
    return true
  } catch (err) {
    console.error('Failed to save army lists to localStorage', err)
    return false
  }
}

export function upsertRoster(rosters: Roster[], roster: Roster): Roster[] {
  const idx = rosters.findIndex((r) => r.id === roster.id)
  if (idx === -1) return [...rosters, roster]
  const next = rosters.slice()
  next[idx] = roster
  return next
}

/**
 * Apply a functional edit to the roster with the given id; no-op when absent.
 * `fn` receives the current stored version, so same-tick edits compose.
 */
export function updateRoster(rosters: Roster[], id: string, fn: (prev: Roster) => Roster): Roster[] {
  const current = rosters.find((r) => r.id === id)
  return current ? upsertRoster(rosters, fn(current)) : rosters
}

/**
 * Copy the roster with the given id, right after the original; no-op when
 * absent. The entries keep their ids, which only have to be unique within one
 * roster, so each champion still leads his regiment (`leadsEntryId`).
 */
export function duplicateRoster(rosters: Roster[], id: string, name: string, copyId: string): Roster[] {
  return rosters.flatMap((r) => (r.id === id ? [r, { ...r, id: copyId, name }] : [r]))
}

export function deleteRoster(rosters: Roster[], id: string): Roster[] {
  return rosters.filter((r) => r.id !== id)
}
