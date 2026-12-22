import type { Army, EquipmentOption, Roster, RosterEntry } from '../data/types'
import { finding, type Finding } from './messages'
import { findUnit, rosterTotalPoints } from './points'
import { summarize } from './summary'

/** Muster Check rules about the army as a whole: points, leaders and composition. */

export function pointsLimitFindings(roster: Roster, army: Army): Finding[] {
  const limit = roster.pointsLimit
  const total = rosterTotalPoints(roster.entries, army)
  return limit > 0 && total > limit ? [finding('error', 'points-over', { total, limit })] : []
}

/** The army has exactly one General, and he is a character who may be one. */
export function generalFindings(roster: Roster, army: Army): Finding[] {
  if (!army.composition.requiresGeneral) return []
  const generals = roster.entries.filter((e) => e.isGeneral)
  const found: Finding[] = []
  if (generals.length === 0) found.push(finding('error', 'no-general', {}))
  if (generals.length > 1) found.push(finding('error', 'multiple-generals', { count: generals.length }))
  for (const g of generals) {
    const unit = findUnit(army, g.unitId)
    if (unit && (unit.canBeGeneral === false || !unit.isCharacter)) {
      found.push(finding('error', 'invalid-general', { unit }, g.id))
    }
  }
  return found
}

/**
 * A character his page makes the General whenever he is taken (Archaon,
 * Paladines del Caos p.16). Raised on his entry, whatever else is wrong with
 * the General, so a stale or half-built list still says who must lead it.
 */
export function mustBeGeneralFindings(roster: Roster, army: Army): Finding[] {
  return roster.entries.flatMap((e) => {
    const unit = e.isGeneral ? undefined : findUnit(army, e.unitId)
    return unit?.mustBeGeneral ? [finding('error', 'must-be-general', { unit }, e.id)] : []
  })
}

/**
 * An army has one BSB. Only checked once a character is TOGGLED into the
 * role (entry.isBSB): overlaps among dedicated BSB units alone are already
 * governed by each army's 0-1 / unitGroupCaps data.
 * A unit whose fixed companion is the army's Battle Standard Bearer (Grom's
 * Niblit, OLD-72) counts as one too, and like a toggled entry it makes the
 * clash worth reporting (OLD-73). So does a General whose page makes him the
 * bearer (Mazdamundi, OLD-74).
 */
export function battleStandardFindings(roster: Roster, army: Army): Finding[] {
  const takesRole = (e: RosterEntry) => {
    const unit = findUnit(army, e.unitId)
    return Boolean(e.isBSB || unit?.companionMagicItems?.isBSB || (unit?.bsbAsGeneral && e.isGeneral))
  }
  const bsbs = roster.entries.filter((e) => takesRole(e) || findUnit(army, e.unitId)?.isBSB)
  return bsbs.length > 1 && bsbs.some(takesRole)
    ? [finding('warning', 'multiple-bsbs', { count: bsbs.length })]
    : []
}

/**
 * Percentage composition, against the agreed points limit. Thresholds and
 * breach verdicts come from summarize(), the same numbers the summary panel
 * renders, so display and enforcement cannot diverge.
 */
export function compositionFindings(roster: Roster, army: Army): Finding[] {
  // With no points limit, summarize() breaches no cap.
  const { caps } = summarize(roster, army)
  const found: Finding[] = []
  if (caps.characters.breached) found.push(finding('warning', 'characters-over', { cap: caps.characters }))
  if (caps.regiments.breached) found.push(finding('warning', 'regiments-min', { cap: caps.regiments }))
  // War machines and chariots share one cap, and monsters have a separate one.
  if (caps.warMachines.breached) found.push(finding('warning', 'warmachines-over', { cap: caps.warMachines }))
  if (caps.monsters.breached) found.push(finding('warning', 'monsters-over', { cap: caps.monsters }))
  return found
}

/**
 * An option the army has only one of (the Throne of Power, which Thorgrim and
 * the generic General both offer): reported once, whoever carries it.
 */
export function onePerArmyFindings(roster: Roster, army: Army): Finding[] {
  const carried = new Map<string, { option: EquipmentOption; count: number }>()
  for (const e of roster.entries) {
    for (const option of findUnit(army, e.unitId)?.options ?? []) {
      if (!option.onePerArmy || !e.optionIds.includes(option.id)) continue
      const seen = carried.get(option.id)
      carried.set(option.id, { option: seen?.option ?? option, count: (seen?.count ?? 0) + 1 })
    }
  }
  return [...carried.values()]
    .filter(({ count }) => count > 1)
    .map(({ option, count }) => finding('warning', 'option-one-per-army', { option, count }))
}
