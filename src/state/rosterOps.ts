import type { Army, Roster, RosterEntry, UnitProfile } from '../data/types'
import { STANDARD_BEARER_ID, isWizardLevelId } from '../data/unitOptions'
import { hasUnitSize } from '../data/unitSize'
import { clampOptionCount, defaultMount, findMagicItem, findUnit, isFixedMagicItem } from '../rules/points'
import { isMagicItemAllowed } from '../rules/magicItems'
import { entrySection } from '../rules/entryView'
import { ledRegiment, mountFitsRegiment, regimentMount } from '../rules/championKit'

let counter = 0
/**
 * Generate a unique id (deterministic-friendly: pass an explicit id in tests).
 * The random component must vary across page loads — `counter` resets to 0 on
 * reload, so a counter-only/seeded scheme would regenerate ids that collide
 * with entries saved in a previous session. Wall-clock time + Math.random keeps
 * ids unique even when crypto.randomUUID is unavailable (insecure contexts).
 */
export function genId(prefix = 'id'): string {
  counter += 1
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`
  return `${prefix}-${counter}-${rand}`
}

export function createRoster(armyId: string, name: string, pointsLimit: number, id?: string): Roster {
  return {
    id: id ?? genId('roster'),
    name: name.trim() || 'Untitled Army',
    armyId,
    pointsLimit,
    entries: [],
  }
}

/** Rename the roster (blank names keep the previous behaviour of the input — stored as typed). */
export function renameRoster(roster: Roster, name: string): Roster {
  return { ...roster, name }
}

/** Set the points limit, clamped to a non-negative number (the Roster invariant). */
export function setPointsLimit(roster: Roster, limit: number): Roster {
  return { ...roster, pointsLimit: Math.max(0, Number(limit) || 0) }
}

/** Sensible default size when first adding a unit (its minimum, or 1 for single models). */
export function defaultSize(unit: UnitProfile): number {
  return hasUnitSize(unit) ? (unit.minSize ?? 1) : 1
}

/**
 * Add a new entry for `unit` at its default size. A character who always rides
 * a mount (`mountRequired`, OLD-71) starts on the first one his page lists
 * (`defaultMount`, which also prices him in the unit picker).
 */
export function addEntry(roster: Roster, unit: UnitProfile, id?: string): Roster {
  const mount = defaultMount(unit)
  const entry: RosterEntry = {
    id: id ?? genId('entry'),
    unitId: unit.id,
    size: defaultSize(unit),
    optionIds: [],
    magicItemIds: [],
    ...(mount ? { mountId: mount.id } : {}),
  }
  return { ...roster, entries: [...roster.entries, entry] }
}

export function removeEntry(roster: Roster, entryId: string): Roster {
  return { ...roster, entries: roster.entries.filter((e) => e.id !== entryId) }
}

/**
 * Duplicate an entry, inserting the copy immediately after the original. The
 * copy is never the General (only one is allowed), and its arrays are cloned so
 * editing the copy never mutates the original. A verbatim copy of a character's
 * unique magic items will (correctly) trip the uniqueness check in validation.
 */
export function duplicateEntry(roster: Roster, entryId: string, id?: string): Roster {
  const idx = roster.entries.findIndex((e) => e.id === entryId)
  if (idx === -1) return roster
  const src = roster.entries[idx]
  const copy: RosterEntry = {
    ...src,
    id: id ?? genId('entry'),
    optionIds: [...src.optionIds],
    magicItemIds: [...src.magicItemIds],
    ...(src.companionMagicItemIds ? { companionMagicItemIds: [...src.companionMagicItemIds] } : {}),
    ...(src.leftOutIds ? { leftOutIds: [...src.leftOutIds] } : {}),
    ...(src.optionCounts ? { optionCounts: { ...src.optionCounts } } : {}),
    isGeneral: false,
    isBSB: false,
    // Each regiment has one champion, so the copy needs another.
    leadsEntryId: undefined,
  }
  const entries = [...roster.entries]
  entries.splice(idx + 1, 0, copy)
  return { ...roster, entries }
}

/**
 * Put back a removed entry (the undo), before the entry that followed it, or at
 * the end when none did or that one is gone too. The General and the Battle
 * Standard Bearer named in the meantime keep their post.
 */
export function restoreEntry(roster: Roster, entry: RosterEntry, nextId: string | undefined): Roster {
  if (roster.entries.some((e) => e.id === entry.id)) return roster
  const restored: RosterEntry = {
    ...entry,
    isGeneral: entry.isGeneral && !roster.entries.some((e) => e.isGeneral),
    isBSB: entry.isBSB && !roster.entries.some((e) => e.isBSB),
  }
  const entries = [...roster.entries]
  const next = entries.findIndex((e) => e.id === nextId)
  entries.splice(next === -1 ? entries.length : next, 0, restored)
  return { ...roster, entries }
}

/**
 * The slot `entryId` moves to going up (`-1`) or down (`1`): the nearest entry
 * shown in the same section of the editor, or undefined at the section's end.
 */
export function moveTarget(roster: Roster, entryId: string, dir: -1 | 1, army: Army): number | undefined {
  const sectionAt = (i: number) => {
    const unit = findUnit(army, roster.entries[i].unitId)
    return unit && entrySection(unit.role)
  }
  const idx = roster.entries.findIndex((e) => e.id === entryId)
  if (idx === -1) return undefined
  for (let i = idx + dir; i >= 0 && i < roster.entries.length; i += dir) {
    if (sectionAt(i) === sectionAt(idx)) return i
  }
  return undefined
}

/** Move an entry one place up or down within its section; a no-op at the ends. */
export function moveEntry(roster: Roster, entryId: string, dir: -1 | 1, army: Army): Roster {
  const idx = roster.entries.findIndex((e) => e.id === entryId)
  const target = moveTarget(roster, entryId, dir, army)
  if (target === undefined) return roster
  const entries = [...roster.entries]
  ;[entries[idx], entries[target]] = [entries[target], entries[idx]]
  return { ...roster, entries }
}

export function updateEntry(roster: Roster, entryId: string, patch: Partial<RosterEntry>): Roster {
  return {
    ...roster,
    entries: roster.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
  }
}

/** Toggle an equipment option on an entry. */
export function toggleOption(roster: Roster, entryId: string, optionId: string): Roster {
  return {
    ...roster,
    entries: roster.entries.map((e) => {
      if (e.id !== entryId) return e
      const has = e.optionIds.includes(optionId)
      const optionIds = has ? e.optionIds.filter((o) => o !== optionId) : [...e.optionIds, optionId]
      // A unit magic standard is carried by the standard bearer — dropping the
      // Standard Bearer command option clears any chosen magic standard.
      const magicStandardId =
        optionId === STANDARD_BEARER_ID && has ? undefined : e.magicStandardId
      return { ...e, optionIds, magicStandardId }
    }),
  }
}

/**
 * Set how many of a `counted` option the entry buys (OLD-63). The count is
 * stored as a whole number in `[0, maxCount]`: a fraction is floored, a
 * negative or non-finite value counts as 0, and 0 removes the key (and the
 * whole `optionCounts` once it is empty, so the entry is back to its saved
 * shape). An id that is not a counted option of the entry's unit leaves the
 * roster unchanged.
 */
export function setOptionCount(roster: Roster, entryId: string, army: Army, optionId: string, n: number): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  const unit = entry ? findUnit(army, entry.unitId) : undefined
  const option = unit?.options?.find((o) => o.id === optionId && o.counted)
  if (!entry || !option) return roster
  const count = clampOptionCount(option, n)
  const optionCounts = { ...entry.optionCounts }
  if (count > 0) optionCounts[optionId] = count
  else delete optionCounts[optionId]
  const next: RosterEntry = { ...entry, optionCounts }
  if (Object.keys(optionCounts).length === 0) delete next.optionCounts
  return { ...roster, entries: roster.entries.map((e) => (e.id === entryId ? next : e)) }
}

/** Select the unit's magic standard (a banner item id), or clear it with `null`. */
export function selectMagicStandard(roster: Roster, entryId: string, itemId: string | null): Roster {
  return updateEntry(roster, entryId, { magicStandardId: itemId ?? undefined })
}

/**
 * Leave out, or take back, a fixed magic item or rune group of a character whose
 * page lets the player choose (`fixedItemsOptional`, Enanos p.81). Any other
 * character's fixed items are locked: the roster comes back unchanged.
 */
export function toggleFixed(roster: Roster, entryId: string, id: string, army: Army): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  const unit = entry ? findUnit(army, entry.unitId) : undefined
  if (!entry || !unit?.fixedItemsOptional) return roster
  const { leftOutIds = [], ...rest } = entry
  const next = leftOutIds.includes(id) ? leftOutIds.filter((x) => x !== id) : [...leftOutIds, id]
  const updated: RosterEntry = next.length > 0 ? { ...rest, leftOutIds: next } : rest
  return { ...roster, entries: roster.entries.map((e) => (e.id === entryId ? updated : e)) }
}

/**
 * Toggle a magic item on a character entry. An item the unit's own page fixes
 * (OLD-63) goes through `toggleFixed`. An item the page forbids
 * (OLD-69) is never added, though a saved roster that holds one can drop it.
 */
export function toggleMagicItem(roster: Roster, entryId: string, itemId: string, army: Army): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  const unit = entry ? findUnit(army, entry.unitId) : undefined
  if (unit && isFixedMagicItem(unit, itemId)) return toggleFixed(roster, entryId, itemId, army)
  if (entry && unit && !entry.magicItemIds.includes(itemId) && !isMagicItemAllowed(unit, itemId)) return roster
  return {
    ...roster,
    entries: roster.entries.map((e) => {
      if (e.id !== entryId) return e
      const has = e.magicItemIds.includes(itemId)
      return {
        ...e,
        magicItemIds: has ? e.magicItemIds.filter((m) => m !== itemId) : [...e.magicItemIds, itemId],
      }
    }),
  }
}

/**
 * Toggle a magic item on the unit's fixed companion (OLD-72, Niblit). Mirrors
 * `toggleMagicItem`: a slot that is full still takes another pick (the Muster
 * Check warns). An id outside the army's pool or a special-character item is
 * never added, though a stale one can be dropped. A unit with no companion comes
 * back unchanged, and an emptied list is removed so the entry is back to its
 * saved shape.
 */
export function toggleCompanionMagicItem(roster: Roster, entryId: string, itemId: string, army: Army): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  const unit = entry ? findUnit(army, entry.unitId) : undefined
  if (!entry || !unit?.companionMagicItems) return roster
  const ids = entry.companionMagicItemIds ?? []
  const has = ids.includes(itemId)
  if (!has) {
    const item = findMagicItem(army, itemId)
    if (!item || item.special) return roster
  }
  const next = has ? ids.filter((m) => m !== itemId) : [...ids, itemId]
  const updated: RosterEntry = { ...entry, companionMagicItemIds: next }
  if (next.length === 0) delete updated.companionMagicItemIds
  return { ...roster, entries: roster.entries.map((e) => (e.id === entryId ? updated : e)) }
}

/**
 * Select the character's mount, or clear it with `null`. Option ids that belong
 * to a DIFFERENT mount's nested options (e.g. a chariot's extra crew after
 * switching to a boar) are dropped — they would linger as stale selections.
 * Unit-own options are always kept. A character who always rides a mount
 * (`mountRequired`, OLD-71) may change it but not be put on foot: `null`
 * leaves the roster unchanged.
 */
export function selectMount(roster: Roster, entryId: string, army: Army, mountId: string | null): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  if (!entry) return roster
  const unit = army.units.find((u) => u.id === entry.unitId)
  if (mountId === null && unit?.mountRequired) return roster
  const otherMountOptionIds = new Set(
    (unit?.mounts ?? [])
      .filter((m) => m.id !== mountId)
      .flatMap((m) => (m.options ?? []).map((o) => o.id)),
  )
  return updateEntry(roster, entryId, {
    mountId: mountId ?? undefined,
    optionIds: entry.optionIds.filter((id) => !otherMountOptionIds.has(id)),
  })
}

/**
 * Put a champion at the head of a regiment, or of none with `null`. He gets on the
 * mount his regiment rides, and off one that only goes with another regiment.
 */
export function selectRegiment(roster: Roster, entryId: string, army: Army, regimentEntryId: string | null): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  const unit = entry && findUnit(army, entry.unitId)
  if (!entry || !unit?.leads) return roster
  const leads = { ...entry, leadsEntryId: regimentEntryId ?? undefined }
  const regiment = ledRegiment(leads, unit, roster.entries, army)?.unit
  const current = unit.mounts?.find((m) => m.id === entry.mountId)
  const kept = current && mountFitsRegiment(current, regiment) ? current : undefined
  const mount = regimentMount(unit, regiment) ?? kept
  return selectMount(updateEntry(roster, entryId, leads), entryId, army, mount?.id ?? null)
}

/** Select the wizard's lore of magic, or clear it with `null`. */
export function selectLore(roster: Roster, entryId: string, loreId: string | null): Roster {
  return updateEntry(roster, entryId, { loreId: loreId ?? undefined })
}

/** Make exactly one entry the General (clears the flag on all others). */
export function setGeneral(roster: Roster, entryId: string): Roster {
  return {
    ...roster,
    entries: roster.entries.map((e) => ({ ...e, isGeneral: e.id === entryId })),
  }
}

/**
 * Toggle an entry in or out of acting as the army Battle Standard Bearer.
 * Turning it on clears the toggle on every other entry: an army has one BSB.
 */
export function toggleBSB(roster: Roster, entryId: string): Roster {
  const on = !roster.entries.find((e) => e.id === entryId)?.isBSB
  return {
    ...roster,
    entries: roster.entries.map((e) =>
      e.id === entryId ? { ...e, isBSB: on } : on && e.isBSB ? { ...e, isBSB: false } : e,
    ),
  }
}

/** Wizard level options are mutually exclusive: selecting one clears the others. */
export function selectWizardLevel(roster: Roster, entryId: string, army: Army, optionId: string | null): Roster {
  const entry = roster.entries.find((e) => e.id === entryId)
  if (!entry) return roster
  const unit = army.units.find((u) => u.id === entry.unitId)
  const levelIds = (unit?.options ?? []).filter((o) => isWizardLevelId(o.id)).map((o) => o.id)
  const kept = entry.optionIds.filter((o) => !levelIds.includes(o))
  const next = optionId ? [...kept, optionId] : kept
  return updateEntry(roster, entryId, { optionIds: next })
}

/** Everything the editor can do to ONE roster entry. */
export interface EntryActions {
  changeSize(size: number): void
  toggleOption(optionId: string): void
  setOptionCount(optionId: string, n: number): void
  selectMount(mountId: string | null): void
  selectRegiment(regimentEntryId: string | null): void
  selectWizardLevel(optionId: string | null): void
  selectLore(loreId: string | null): void
  toggleMagicItem(itemId: string): void
  toggleFixed(id: string): void
  toggleCompanionMagicItem(itemId: string): void
  selectMagicStandard(itemId: string | null): void
  setGeneral(): void
  toggleBSB(): void
  duplicate(): void
  moveUp(): void
  moveDown(): void
  remove(): void
}

/**
 * Bind the per-entry transforms above to one entry through the editor's
 * `commit`. EntryRow's whole write interface is this object — a new entry
 * capability means a new method here, not a new prop threaded through Editor.
 */
export function entryActions(
  commit: (fn: (prev: Roster) => Roster) => void,
  army: Army,
  entryId: string,
): EntryActions {
  return {
    changeSize: (size) => commit((prev) => updateEntry(prev, entryId, { size })),
    toggleOption: (optionId) => commit((prev) => toggleOption(prev, entryId, optionId)),
    setOptionCount: (optionId, n) => commit((prev) => setOptionCount(prev, entryId, army, optionId, n)),
    selectMount: (mountId) => commit((prev) => selectMount(prev, entryId, army, mountId)),
    selectRegiment: (regimentEntryId) => commit((prev) => selectRegiment(prev, entryId, army, regimentEntryId)),
    selectWizardLevel: (optionId) => commit((prev) => selectWizardLevel(prev, entryId, army, optionId)),
    selectLore: (loreId) => commit((prev) => selectLore(prev, entryId, loreId)),
    toggleMagicItem: (itemId) => commit((prev) => toggleMagicItem(prev, entryId, itemId, army)),
    toggleFixed: (id) => commit((prev) => toggleFixed(prev, entryId, id, army)),
    toggleCompanionMagicItem: (itemId) => commit((prev) => toggleCompanionMagicItem(prev, entryId, itemId, army)),
    selectMagicStandard: (itemId) => commit((prev) => selectMagicStandard(prev, entryId, itemId)),
    setGeneral: () => commit((prev) => setGeneral(prev, entryId)),
    toggleBSB: () => commit((prev) => toggleBSB(prev, entryId)),
    duplicate: () => commit((prev) => duplicateEntry(prev, entryId)),
    moveUp: () => commit((prev) => moveEntry(prev, entryId, -1, army)),
    moveDown: () => commit((prev) => moveEntry(prev, entryId, 1, army)),
    remove: () => commit((prev) => removeEntry(prev, entryId)),
  }
}
