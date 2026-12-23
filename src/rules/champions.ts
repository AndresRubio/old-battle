import type { Army, Roster, RosterEntry, UnitProfile } from '../data/types'
import { ledRegiment, mountFitsRegiment, possibleRegiments, regimentMount, type Regiment } from './championKit'
import { finding, type Finding } from './messages'
import { findUnit } from './points'

/**
 * Regiment champions: "Un regimiento puede incluir un único personaje Paladín"
 * (Reglamento), so every champion needs a regiment of his own among those he
 * `leads`. Different champions compete for the same regiments, so counting each
 * kind by itself is not enough: this pairs them off one by one. Champions and
 * regiments are named by their position in the roster's entries.
 */

/** The regiments each champion could lead. */
type Choices = Map<number, number[]>

/**
 * Pair champions with regiments, as many as possible (augmenting paths).
 * Returns the champion that holds each regiment.
 */
function pairOff(choices: Choices): Map<number, number> {
  const holder = new Map<number, number>()
  const seat = (champion: number, tried: Set<number>): boolean =>
    choices.get(champion)!.some((regiment) => {
      if (tried.has(regiment)) return false
      tried.add(regiment)
      const current = holder.get(regiment)
      if (current !== undefined && !seat(current, tried)) return false
      holder.set(regiment, champion)
      return true
    })
  for (const champion of choices.keys()) seat(champion, new Set())
  return holder
}

interface Contest {
  champions: Set<number>
  regiments: Set<number>
}

/**
 * Everyone who competes with a champion left without a regiment. Every regiment
 * reached here has a holder: a free one would have gone to that champion.
 */
function contestOf(champion: number, choices: Choices, holder: Map<number, number>): Contest {
  const champions = new Set([champion])
  const regiments = new Set<number>()
  // A Set visits what is added to it while it is being walked.
  for (const c of champions) {
    for (const regiment of choices.get(c)!) {
      regiments.add(regiment)
      champions.add(holder.get(regiment)!)
    }
  }
  return { champions, regiments }
}

/** The contests, merged where they fight over the same regiment: that is one problem, told once. */
function contests(choices: Choices): Contest[] {
  const holder = pairOff(choices)
  const seated = new Set(holder.values())
  let found: Contest[] = []
  for (const champion of choices.keys()) {
    if (seated.has(champion)) continue
    const next = contestOf(champion, choices, holder)
    const overlaps = (c: Contest) => [...c.regiments].some((r) => next.regiments.has(r))
    const same = found.filter(overlaps)
    found = found.filter((c) => !same.includes(c))
    for (const c of same) {
      c.champions.forEach((x) => next.champions.add(x))
      c.regiments.forEach((x) => next.regiments.add(x))
    }
    found.push(next)
  }
  return found
}

/**
 * The units an army has only as champions: Slayer Paladins may make up a whole
 * unit, of the minimum size like any other (Enanos p.79). While the army also has
 * that unit bought as such, they join it.
 */
export function unitsOfChampionsOnly(roster: Roster, army: Army): string[] {
  const units = roster.entries.flatMap((e) => findUnit(army, e.unitId) ?? [])
  const shared = new Set(units.flatMap((u) => (u.sharesRegiment ? u.leads! : [])))
  return [...shared].filter((id) => {
    const members = units.filter((u) => u.sharesRegiment && u.leads!.includes(id)).length
    return !units.some((u) => u.id === id) && members >= (findUnit(army, id)?.minSize ?? 1)
  })
}

/** Slayer Paladins count towards the minimum size of the unit they join, or of several between them (Enanos p.79). */
export function championsFillUnits(unit: UnitProfile, entries: RosterEntry[], army: Army): boolean {
  const joining = entries.filter((e) => {
    const champion = findUnit(army, e.unitId)
    return champion?.sharesRegiment && champion.leads!.includes(unit.id)
  }).length
  const missing = entries
    .filter((e) => e.unitId === unit.id)
    .reduce((sum, e) => sum + Math.max(0, (unit.minSize ?? 1) - e.size), 0)
  return missing <= joining
}

export function championFindings(roster: Roster, army: Army): Finding[] {
  const units = roster.entries.map((e) => findUnit(army, e.unitId))
  const choices: Choices = new Map()
  const withoutRegiment = new Set<UnitProfile>()
  const ownUnits = unitsOfChampionsOnly(roster, army)
  units.forEach((unit, champion) => {
    if (!unit?.leads) return
    if (unit.sharesRegiment && unit.leads.some((id) => ownUnits.includes(id))) return
    const led = ledRegiment(roster.entries[champion], unit, roster.entries, army)
    // The one the player chose, else any he could lead.
    const regiments = led ? [roster.entries.indexOf(led.entry)] : units.flatMap((u, i) => (u && unit.leads!.includes(u.id) ? [i] : []))
    if (regiments.length === 0) withoutRegiment.add(unit)
    else if (!unit.sharesRegiment) choices.set(champion, regiments)
  })

  // In roster order, each kind once.
  const kinds = (entries: Set<number>) => [...new Set([...entries].sort((a, b) => a - b).map((i) => units[i]!))]
  return [
    ...[...withoutRegiment].map((unit): Finding => ({
      severity: 'warning',
      rule: 'champion-no-regiment',
      params: { unit, leads: unit.leads!.flatMap((id) => findUnit(army, id) ?? []) },
    })),
    ...contests(choices).map((c): Finding => ({
      severity: 'warning',
      rule: 'champion-shares-regiment',
      params: {
        champions: kinds(c.champions),
        championCount: c.champions.size,
        regiments: kinds(c.regiments),
        regimentCount: c.regiments.size,
      },
    })),
  ]
}

/**
 * What a champion takes from his own regiment: until the player says which one it
 * is, his kit is missing from his price; and he rides what the regiment rides.
 */
export function championRegimentFindings(roster: Roster, army: Army): Finding[] {
  return roster.entries.flatMap((entry): Finding[] => {
    const unit = findUnit(army, entry.unitId)
    if (!unit?.leads) return []
    const regiment = ledRegiment(entry, unit, roster.entries, army)?.unit
    const mount = unit.mounts?.find((m) => m.id === entry.mountId)
    const due = regimentMount(unit, regiment)
    const found: Finding[] = []
    // A daemon champion has no kit to copy, but must ride if his regiment does.
    const matters = (r: Regiment) => unit.takesRegimentKit || regimentMount(unit, r.unit) !== undefined
    if (!regiment && possibleRegiments(unit, roster.entries, army).some(matters)) {
      found.push(finding('warning', 'champion-regiment-unset', { unit }, entry.id))
    }
    if (mount && !mountFitsRegiment(mount, regiment)) {
      const regiments = mount.withRegiments!.ids.flatMap((id) => findUnit(army, id) ?? [])
      found.push(finding('warning', 'champion-mount-other-regiment', { unit, mount, regiments }, entry.id))
    } else if (regiment && due && due !== mount) {
      found.push(finding('warning', 'champion-mount-missing', { unit, mount: due, regiment }, entry.id))
    }
    return found
  })
}
