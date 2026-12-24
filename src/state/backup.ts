import type { Roster } from '../data/types'
import { readRosters } from './storage'

/**
 * The backup file: every list as the app stores it, in an envelope that says who
 * wrote it. VERSION goes up only when an older app would misread the file; a new
 * optional roster field does not count.
 */
const APP = 'old-battle'
const VERSION = 1

export function backupText(rosters: Roster[], savedAt: Date): string {
  return JSON.stringify({ app: APP, version: VERSION, savedAt: savedAt.toISOString(), rosters })
}

/** Named after the player's own day, not the UTC one. */
export function backupFileName(savedAt: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `old-battle-lists-${savedAt.getFullYear()}-${two(savedAt.getMonth() + 1)}-${two(savedAt.getDate())}.json`
}

export interface Backup {
  rosters: Roster[]
  /** Undefined when the file carries no readable date. */
  savedAt: Date | undefined
  /** Part of the file could not be read, and is left out of `rosters`. */
  damaged: boolean
}

/** Why a file cannot be loaded; each is the key of its message in `lang.ts`. */
export type BackupProblem = 'notBackup' | 'newerBackup' | 'emptyBackup' | 'damagedBackup'

function parseObject(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function readDate(x: unknown): Date | undefined {
  const date = new Date(typeof x === 'string' ? x : NaN)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/** Read a backup file by its content alone, never throwing. The file may come from anyone. */
export function readBackup(text: string): Backup | { problem: BackupProblem } {
  const { app, version, savedAt, rosters: stored } = parseObject(text)
  if (app !== APP || !Number.isInteger(version)) return { problem: 'notBackup' }
  if ((version as number) > VERSION) return { problem: 'newerBackup' }
  if (!Array.isArray(stored)) return { problem: 'notBackup' }
  if (stored.length === 0) return { problem: 'emptyBackup' }
  const { rosters, damaged } = readRosters(stored)
  return rosters.length === 0 ? { problem: 'damagedBackup' } : { rosters, savedAt: readDate(savedAt), damaged }
}

export interface RestoreItem {
  /** `new` and `copy` are added; `same` is here already, and `roster` is the player's own. */
  kind: 'new' | 'same' | 'copy'
  roster: Roster
}

/** The same text for the same content: key order and undefined fields make no difference. */
function canonical(roster: Roster): string {
  return JSON.stringify(roster, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  )
}

/**
 * What loading `incoming` does to the lists here, in the order of the file.
 * Nothing is ever overwritten: a list that differs from the one with its id
 * comes in as a copy, unless that very copy is here from an earlier load.
 */
export function planRestore(
  mine: Roster[],
  incoming: Roster[],
  { copyName, newId }: { copyName: (name: string) => string; newId: () => string },
): RestoreItem[] {
  const here = mine.slice()
  return incoming.map((roster) => {
    const add = (kind: 'new' | 'copy', added: Roster): RestoreItem => {
      here.push(added)
      return { kind, roster: added }
    }
    const own = here.find((r) => r.id === roster.id)
    if (!own) return add('new', roster)
    if (canonical(own) === canonical(roster)) return { kind: 'same', roster: own }

    const copy = { ...roster, name: copyName(roster.name) }
    const earlier = here.find((r) => r.name === copy.name && canonical({ ...r, id: copy.id }) === canonical(copy))
    return earlier ? { kind: 'same', roster: earlier } : add('copy', { ...copy, id: newId() })
  })
}
