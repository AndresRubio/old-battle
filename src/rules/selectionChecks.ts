import type { Army, Roster, RosterEntry, SelectionRules } from '../data/types'
import { effectiveMax } from './availability'
import { unitsOfChampionsOnly } from './champions'
import { finding, type Finding } from './messages'
import { findUnit } from './points'

/** Muster Check rules about how many of a unit an army may take, and what it needs first. */

type RatioCap = NonNullable<SelectionRules['ratioCaps']>[number]
type Dependency = NonNullable<SelectionRules['dependencies']>[number]

const countOf = (entries: RosterEntry[], ids: string[]) => entries.filter((e) => ids.includes(e.unitId)).length
const modelsIn = (entries: RosterEntry[]) => entries.reduce((sum, e) => sum + e.size, 0)

/**
 * 0-X availability, reported once per offending unit. A cap some Generals lift
 * does not apply while one of them leads the army.
 */
export function unitMaxFindings(roster: Roster, army: Army): Finding[] {
  return [...new Set(roster.entries.map((e) => e.unitId))].flatMap((unitId) => {
    const unit = findUnit(army, unitId)
    const max = unit ? effectiveMax(unit, roster.entries) : undefined
    const count = countOf(roster.entries, [unitId])
    return unit && max !== undefined && count > max ? [finding('warning', 'unit-max', { unit, count })] : []
  })
}

/**
 * 0-N caps that span several unit variants the book treats as one slot
 * (e.g. all Runesmith ranks together). See army.selectionRules.unitGroupCaps.
 */
export function unitGroupFindings(roster: Roster, army: Army): Finding[] {
  return (army.selectionRules?.unitGroupCaps ?? []).flatMap(({ ids, max, labelEn, labelEs }) => {
    const count = ids.reduce((sum, id) => sum + countOf(roster.entries, [id]), 0)
    return count > max ? [finding('warning', 'unit-group-max', { labelEn, labelEs, max, count })] : []
  })
}

/**
 * How many a ratio cap allows, from the points limit and/or the number of other
 * qualifying entries (or their models). Undefined when it cannot be computed: a
 * points-only cap with no points limit, skipped like the composition percentages.
 */
function ratioAllowance(cap: RatioCap, { entries, pointsLimit }: Roster): number | undefined {
  const { perPoints, perUnit, floor, absoluteMax } = cap
  const byPoints = perPoints !== undefined && pointsLimit > 0 ? Math.floor(pointsLimit / perPoints) : undefined
  if (byPoints === undefined && perUnit === undefined && floor === undefined) return undefined

  let allowed = byPoints ?? 0
  if (perUnit) {
    const matching = entries.filter(
      (e) => perUnit.ids.includes(e.unitId) && (perUnit.minSize === undefined || e.size >= perUnit.minSize),
    )
    allowed += (perUnit.multiplier ?? 1) * (perUnit.countModels ? modelsIn(matching) : matching.length)
  }
  // A fractional multiplier (e.g. "half the unit, rounding down") can produce a
  // non-integer limit, so round down before any clamps. The floor raises it,
  // then absoluteMax caps it (applied last, so it wins).
  return Math.min(Math.max(Math.floor(allowed), floor ?? -Infinity), absoluteMax ?? Infinity)
}

/** See army.selectionRules.ratioCaps. */
export function ratioCapFindings(roster: Roster, army: Army): Finding[] {
  const ownUnits = unitsOfChampionsOnly(roster, army)
  return (army.selectionRules?.ratioCaps ?? []).flatMap((cap) => {
    // Capped quantity: summed models (entry sizes) when countModels, else entry count,
    // plus the unit its own champions make up by themselves.
    const capped = roster.entries.filter((e) => e.unitId === cap.unitId)
    const count = cap.countModels ? modelsIn(capped) : capped.length + (ownUnits.includes(cap.unitId) ? 1 : 0)
    const allowed = ratioAllowance(cap, roster)
    if (count === 0 || allowed === undefined || count <= allowed) return []
    return [finding('warning', 'unit-ratio-max', { labelEn: cap.labelEn, labelEs: cap.labelEs, allowed, count })]
  })
}

function isDependencyMet(dep: Dependency, entries: RosterEntry[], army: Army): boolean {
  const { requiresAnyOf, requiresGeneral, requiresOption } = dep
  if (entries.some((e) => requiresAnyOf.includes(e.unitId) && (!requiresGeneral || e.isGeneral))) return true
  return (
    requiresOption !== undefined &&
    entries.some((e) => e.optionIds.includes(requiresOption) && findUnit(army, e.unitId)?.isCharacter)
  )
}

/** A unit may only be included when a prerequisite is present. See army.selectionRules.dependencies. */
export function dependencyFindings(roster: Roster, army: Army): Finding[] {
  return (army.selectionRules?.dependencies ?? [])
    .filter((dep) => countOf(roster.entries, [dep.unitId]) > 0 && !isDependencyMet(dep, roster.entries, army))
    .map((dep) =>
      finding('warning', 'unit-requires', {
        labelEn: dep.labelEn,
        labelEs: dep.labelEs,
        requiresLabelEn: dep.requiresLabelEn,
        requiresLabelEs: dep.requiresLabelEs,
        asGeneral: dep.requiresGeneral,
        fallbackUnits: dep.requiresAnyOf.map((id) => findUnit(army, id) ?? id),
      }),
    )
}
