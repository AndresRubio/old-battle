import { EQUIPMENT_LIST, KIT_OF_OPTION, KIT_REPLACES, type KitItem } from '../data/equipmentList'
import type { Army, MountOption, RosterEntry, UnitProfile } from '../data/types'

/** A regiment on the roster, with its profile. */
export interface Regiment {
  entry: RosterEntry
  unit: UnitProfile
}

/** The regiments on the roster this champion may lead, in roster order. */
export function possibleRegiments(champion: UnitProfile, entries: RosterEntry[], army: Army): Regiment[] {
  return entries.flatMap((entry) => {
    if (!champion.leads?.includes(entry.unitId)) return []
    const unit = army.units.find((u) => u.id === entry.unitId)
    return unit ? [{ entry, unit }] : []
  })
}

/** The regiment the player chose for him, while it is on the roster and he may lead it. */
export function ledRegiment(entry: RosterEntry, champion: UnitProfile, entries: RosterEntry[], army: Army): Regiment | undefined {
  if (!entry.leadsEntryId) return undefined
  return possibleRegiments(champion, entries, army).find((r) => r.entry.id === entry.leadsEntryId)
}

/** What a champion of this regiment wears and carries, and pays for. */
export function regimentKit({ entry, unit }: Regiment): KitItem[] {
  const bought = (unit.options ?? []).flatMap((o) => (entry.optionIds.includes(o.id) && KIT_OF_OPTION[o.id]) || [])
  const replaced = bought.map((item) => KIT_REPLACES[item])
  return [...(unit.championKit ?? []).filter((item) => !replaced.includes(item)), ...bought]
}

/** The kit this champion takes from the regiment he leads: none until he has one. */
export function championKit(entry: RosterEntry, champion: UnitProfile, entries: RosterEntry[], army: Army): KitItem[] {
  const regiment = champion.takesRegimentKit ? ledRegiment(entry, champion, entries, army) : undefined
  return regiment ? regimentKit(regiment) : []
}

export const kitPoints = (kit: KitItem[]): number => kit.reduce((sum, item) => sum + EQUIPMENT_LIST[item].points, 0)

/** Whether a mount goes with the regiment he leads. A mount of no regiment in particular always does. */
export function mountFitsRegiment(mount: MountOption, regiment: UnitProfile | undefined): boolean {
  return !mount.withRegiments || (regiment !== undefined && mount.withRegiments.ids.includes(regiment.id))
}

/** The mount he must ride because his regiment does. */
export function regimentMount(champion: UnitProfile, regiment: UnitProfile | undefined): MountOption | undefined {
  return champion.mounts?.find((m) => m.withRegiments && !m.withRegiments.optional && mountFitsRegiment(m, regiment))
}

/** The mounts to offer: those that fit his regiment, and the one he rides, so that a wrong one can be taken off. */
export function offeredMounts(entry: RosterEntry, champion: UnitProfile, entries: RosterEntry[], army: Army): MountOption[] {
  const regiment = ledRegiment(entry, champion, entries, army)?.unit
  return (champion.mounts ?? []).filter((m) => m.id === entry.mountId || mountFitsRegiment(m, regiment))
}
