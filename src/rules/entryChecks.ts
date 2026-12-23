import type { Army, RosterEntry, UnitProfile } from '../data/types'
import { STANDARD_BEARER_ID } from '../data/unitOptions'
import { championsFillUnits } from './champions'
import { isValidMagicStandard, magicStandardNeedsBearer } from './entryView'
import { companionMagicItemFindings, entryMagicItemFindings } from './magicItems'
import { finding, type Finding } from './messages'
import { findMagicItem, findUnit, isOptionBought, unmetRequirement } from './points'

/** Muster Check rules about one roster entry: size, items, options and mount. */

type EntryCheck = (entry: RosterEntry, unit: UnitProfile, army: Army, entries: RosterEntry[]) => Finding[]

const sizeFindings: EntryCheck = (e, unit, army, entries) => {
  const { minSize, maxSize } = unit
  const found: Finding[] = []
  if (minSize !== undefined && e.size < minSize && !championsFillUnits(unit, entries, army)) {
    found.push(finding('warning', 'min-size', { unit, size: e.size, minSize }, e.id))
  }
  if (maxSize !== undefined && e.size > maxSize) {
    found.push(finding('warning', 'max-size', { unit, size: e.size, maxSize }, e.id))
  }
  return found
}

const standardBearerFindings: EntryCheck = (e, unit) =>
  unit.standardRequired && !e.optionIds.includes(STANDARD_BEARER_ID)
    ? [finding('warning', 'standard-required', { unit }, e.id)]
    : []

/**
 * Unit magic standard (carried by a regiment's standard bearer). Only units
 * the army list allows may take one. The books set no points ceiling: the
 * standard simply costs what its card says, so there is no cap to check.
 * See CITATIONS.md, "Magic-standard caps".
 */
const magicStandardFindings: EntryCheck = (e, unit, army) => {
  if (!e.magicStandardId) return []
  if (!unit.magicStandard) return [finding('warning', 'magic-standard-not-allowed', { unit }, e.id)]
  const found: Finding[] = []
  // Where a standard bearer exists to be bought, the magic standard needs
  // one, and it must be paid for. See magicStandardNeedsBearer.
  if (magicStandardNeedsBearer(unit) && !e.optionIds.includes(STANDARD_BEARER_ID)) {
    found.push(finding('warning', 'magic-standard-no-bearer', { unit }, e.id))
  }
  const item = findMagicItem(army, e.magicStandardId)
  if (!item || !isValidMagicStandard(item)) {
    found.push(finding('warning', 'magic-standard-invalid-item', { unit, item, itemId: e.magicStandardId }, e.id))
  }
  return found
}

/**
 * Mutually-exclusive options on one model (e.g. the four Marks of Chaos:
 * a model may bear only one). See EquipmentOption.exclusiveGroup.
 */
const exclusiveOptionFindings: EntryCheck = (e, unit) => {
  const counts = new Map<string, number>()
  for (const id of e.optionIds) {
    const group = unit.options?.find((o) => o.id === id)?.exclusiveGroup
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1)
  }
  return [...counts]
    .filter(([, count]) => count > 1)
    .map(([group, count]) => finding('warning', 'options-exclusive-group', { unit, group, count }, e.id))
}

/**
 * Stale mount options: selections that belong to a mount the character is
 * no longer riding (after a mount change or dismount). They contribute 0
 * points, so flag them for the user to clean the entry up.
 */
const staleMountOptionFindings: EntryCheck = (e, unit) =>
  (unit.mounts ?? []).flatMap((mount) => {
    const options = mount.id === e.mountId ? [] : (mount.options ?? []).filter((o) => e.optionIds.includes(o.id))
    return options.length > 0 ? [finding('warning', 'mount-options-stale', { unit, mount, options }, e.id)] : []
  })

/** An option only a mounted model may use (e.g. a Chaos character's cavalry lance). See EquipmentOption.requiresMount. */
const mountedOnlyOptionFindings: EntryCheck = (e, unit) =>
  e.mountId || unit.mount
    ? []
    : (unit.options ?? [])
        .filter((o) => o.requiresMount && e.optionIds.includes(o.id))
        .map((option) => finding('warning', 'option-requires-mount', { unit, option }, e.id))

/** The Dwarf Throne of Power belongs to the army General (Enanos p.83). */
const generalOnlyOptionFindings: EntryCheck = (e, unit) =>
  e.isGeneral
    ? []
    : (unit.options ?? [])
        .filter((o) => o.onlyAsGeneral && e.optionIds.includes(o.id))
        .map((option) => finding('warning', 'option-general-only', { unit, option }, e.id))

/**
 * An option bought without the option it belongs to (the Paymaster's bodyguard
 * standard bearer without the bodyguard, Mercenarios p.28). See requiresOptionId.
 */
const optionRequirementFindings: EntryCheck = (e, unit) =>
  (unit.options ?? []).flatMap((option) => {
    if (!isOptionBought(option, e.optionIds, e.optionCounts)) return []
    const required = unmetRequirement(unit, option, e.optionIds, e.optionCounts)
    return required ? [finding('warning', 'option-requires-option', { unit, option, required }, e.id)] : []
  })

/**
 * A character who always rides one of his mounts (Imrik, Altos Elfos p.94).
 * A roster saved before the flag may hold him on foot, or on a mount id
 * the unit no longer offers: both count as no mount.
 */
const mountRequiredFindings: EntryCheck = (e, unit) =>
  unit.mountRequired && unit.mounts?.length && !unit.mounts.some((m) => m.id === e.mountId)
    ? [finding('warning', 'mount-required', { unit, mounts: unit.mounts }, e.id)]
    : []

/** A mount that requires an option (e.g. a daemonic mount needs the matching Mark of Chaos). See MountOption.requiresOption. */
const mountRequirementFindings: EntryCheck = (e, unit) => {
  const mount = e.mountId ? unit.mounts?.find((m) => m.id === e.mountId) : undefined
  const requiredOptionId = mount?.requiresOption
  if (!mount || !requiredOptionId || e.optionIds.includes(requiredOptionId)) return []
  const requiredOption = unit.options?.find((o) => o.id === requiredOptionId)
  return [finding('warning', 'mount-requires-option', { unit, mount, requiredOption, requiredOptionId }, e.id)]
}

/** In the order the Muster Check lists them. */
const ENTRY_CHECKS: EntryCheck[] = [
  sizeFindings,
  standardBearerFindings,
  entryMagicItemFindings,
  companionMagicItemFindings,
  magicStandardFindings,
  exclusiveOptionFindings,
  staleMountOptionFindings,
  mountedOnlyOptionFindings,
  generalOnlyOptionFindings,
  optionRequirementFindings,
  mountRequiredFindings,
  mountRequirementFindings,
]

export function entryFindings(entry: RosterEntry, army: Army, entries: RosterEntry[]): Finding[] {
  const unit = findUnit(army, entry.unitId)
  if (!unit) return [finding('error', 'unknown-unit', { unitId: entry.unitId }, entry.id)]
  return ENTRY_CHECKS.flatMap((check) => check(entry, unit, army, entries))
}
