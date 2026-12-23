import type { Army, Roster, RosterEntry, UnitProfile } from '../data/types'
import { finding, type Finding } from './messages'
import { entryPoints, findUnit } from './points'

/**
 * Chaos warbands: every warlord brings a host of his own, "una o más unidades",
 * worth at least what he costs, or what his page says (Reino del Caos pp.96-117).
 * No unit can be in two hosts, so having enough points in all is not enough: the
 * units must also divide. A set of units is written as the bits of a number.
 */

interface Warlord {
  entry: RosterEntry
  unit: UnitProfile
  /** The points his host must reach. */
  need: number
  /** The positions of the units he may take, and of those he may take just one of. */
  own: number[]
  extra: number[]
}

/** Every split of more units than this takes too long to try on each keystroke. */
const MAX_UNITS_TO_SPLIT = 12

/** The units he may take: a Mark can narrow them to his god's. */
function hostOf(unit: UnitProfile, entry: RosterEntry): string[] {
  const mark = Object.keys(unit.warband!.unitsByMark ?? {}).find((id) => entry.optionIds.includes(id))
  return mark ? unit.warband!.unitsByMark![mark] : unit.warband!.units
}

/** The warlords in the list who need a host. The rest of the army book's do not matter. */
function warlordsOf(roster: Roster, army: Army): Array<{ entry: RosterEntry; unit: UnitProfile }> {
  const general = roster.entries.find((e) => e.isGeneral)?.unitId
  return roster.entries.flatMap((entry) => {
    const unit = findUnit(army, entry.unitId)
    if (!unit?.warband) return []
    const { onlyIfGeneral } = unit.warband
    return onlyIfGeneral && !(general && onlyIfGeneral.includes(general)) ? [] : [{ entry, unit }]
  })
}

/** The most points his host could have, if every unit were free. */
function mostPoints({ own, extra }: Warlord, points: number[]): number {
  if (own.length === 0) return 0
  return own.reduce((sum, i) => sum + points[i], 0) + Math.max(0, ...extra.map((i) => points[i]))
}

/**
 * The sets of units in use once the warlords who may take one of another kind
 * (Archaon) have their hosts. Theirs is the only host with a limit on its units.
 */
function hostsWithOneExtra(warlords: Warlord[], points: number[]): Set<number> {
  let inUse = new Set([0])
  for (const { own, extra, need } of warlords) {
    const next = new Set<number>()
    for (const used of inUse) {
      const free = own.filter((i) => !(used & (1 << i)))
      for (let pick = 1; pick < 2 ** free.length; pick++) {
        const taken = free.filter((_, k) => pick & (1 << k))
        const worth = taken.reduce((sum, i) => sum + points[i], 0)
        const bits = taken.reduce((set, i) => set | (1 << i), used)
        if (worth >= need) next.add(bits)
        else for (const i of extra) if (!(bits & (1 << i)) && worth + points[i] >= need) next.add(bits | (1 << i))
      }
    }
    inUse = next
  }
  return inUse
}

/**
 * Whether the units can be split so that each warlord has his host. The warlords
 * are served in order. For every set of units handed out, `served` and `partial`
 * keep the best that set can do: the most warlords with a full host, then the most
 * points towards the next. Nothing else about how they were handed out matters.
 */
function canSplit(warlords: Warlord[], points: number[]): boolean {
  const rest = warlords.filter((w) => w.extra.length === 0)
  const sets = 2 ** points.length
  const served = Array.from({ length: sets }, () => -1)
  const partial = Array.from({ length: sets }, () => 0)
  for (const start of hostsWithOneExtra(warlords.filter((w) => w.extra.length > 0), points)) served[start] = 0
  for (let set = 0; set < sets; set++) {
    if (served[set] < 0) continue
    if (served[set] === rest.length) return true
    const { own, need } = rest[served[set]]
    for (const i of own) {
      if (set & (1 << i)) continue
      const next = set | (1 << i)
      const worth = partial[set] + points[i]
      const full = worth >= need
      const count = served[set] + (full ? 1 : 0)
      const left = full ? 0 : worth
      if (count > served[next] || (count === served[next] && left > partial[next])) {
        served[next] = count
        partial[next] = left
      }
    }
  }
  return false
}

export function warbandFindings(roster: Roster, army: Army): Finding[] {
  const needy = warlordsOf(roster, army)
  const usable = new Set(needy.flatMap(({ entry, unit }) => [...hostOf(unit, entry), ...(unit.warband!.plusOneOf ?? [])]))
  const units = roster.entries.filter((e) => usable.has(e.unitId))
  const points = units.map((e) => entryPoints(e, army, roster.entries))
  const positions = (ids: string[]) => units.flatMap((e, i) => (ids.includes(e.unitId) ? [i] : []))
  const warlords = needy.map(({ entry, unit }): Warlord => ({
    entry,
    unit,
    need: unit.warband!.min ?? entryPoints(entry, army, roster.entries),
    own: positions(hostOf(unit, entry)),
    extra: positions(unit.warband!.plusOneOf ?? []),
  }))
  const alone = warlords.filter((w) => mostPoints(w, points) < w.need)
  if (alone.length > 0) {
    return alone.map((w) => finding('warning', 'warband-too-small', { unit: w.unit, need: w.need, have: mostPoints(w, points) }, w.entry.id))
  }
  const need = warlords.reduce((sum, w) => sum + w.need, 0)
  const have = points.reduce((sum, n) => sum + n, 0)
  const enough = have >= need && (units.length > MAX_UNITS_TO_SPLIT || canSplit(warlords, points))
  return enough ? [] : [finding('warning', 'warbands-shared', { warlords: warlords.map((w) => w.unit), need, have })]
}
