import type { RosterEntry, UnitProfile } from '../data/types'

/**
 * A unit's 0-X limit for this roster: its `max`, or no limit while one of its
 * `maxLiftedByGeneral` characters is the General (Reino del Caos p.118, the
 * Harpies). selectionChecks.ts enforces it and the unit picker shows it, so the two
 * cannot disagree.
 */
export function effectiveMax(unit: UnitProfile, entries: RosterEntry[]): number | undefined {
  if (unit.max === undefined) return undefined
  const lifted = unit.maxLiftedByGeneral?.some((id) => entries.some((e) => e.isGeneral && e.unitId === id))
  return lifted ? undefined : unit.max
}
