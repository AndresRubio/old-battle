import { describe, expect, it } from 'vitest'
import { ARMIES, getArmy } from '../data/armies'
import { EQUIPMENT_LIST } from '../data/equipmentList'
import type { Roster, RosterEntry } from '../data/types'
import { exportRosterText } from './exportText'
import { championKit, ledRegiment, offeredMounts, regimentKit } from './championKit'
import { entryPoints, findUnit, rosterTotalPoints } from './points'
import { validateRoster } from './validate'
import { duplicateEntry, removeEntry, selectRegiment } from '../state/rosterOps'

const entry = (unitId: string, over: Partial<RosterEntry> = {}): RosterEntry => ({
  id: unitId, unitId, size: 10, optionIds: [], magicItemIds: [], ...over,
})
const roster = (armyId: string, entries: RosterEntry[]): Roster => ({ id: 'r', name: 'r', armyId, pointsLimit: 0, entries })
/** The list after the player picks this regiment for this champion. */
const led = (armyId: string, championId: string, regiment: RosterEntry, others: RosterEntry[] = []) =>
  selectRegiment(roster(armyId, [entry(championId, { size: 1 }), regiment, ...others]), championId, getArmy(armyId)!, regiment.id)
const championPoints = (r: Roster) => entryPoints(r.entries[0], getArmy(r.armyId)!, r.entries)
const rules = (r: Roster) => validateRoster(r, getArmy(r.armyId)!).map((v) => v.rule)

describe('a champion takes his regiment\'s kit', () => {
  it.each([
    // Regiment kit at Equipment List prices, plus the mount. [army, champion, own price, regiment, options, what he pays on top]
    ['bretonnia', 'br-knightly-champion', 'br-knights-of-the-realm', [], 3 + 1 + 2 + 4 + 3],
    ['bretonnia', 'br-commoner-champion', 'br-bowmen', [], 3],
    ['chaos-dwarfs', 'cd-champion', 'cd-warriors', [], 3 + 1 + 2],
    ['chaos-dwarfs', 'cd-hobgoblin-champion', 'cd-wolf-riders', [], 1 + 4],
    ['dark-elves', 'de-master', 'de-cold-one-knights', [], 3 + 1 + 10],
    ['dwarfs', 'dw-paladin', 'dw-thunderers', [], 2 + 3],
    ['empire', 'emp-paladin', 'emp-halberdiers', [], 2],
    ['empire', 'emp-paladin', 'emp-halberdiers', ['shield'], 2 + 1],
    ['empire', 'emp-paladin', 'emp-pistoliers', [], 2 + 2 + 2 + 3],
    ['high-elves', 'he-paladin', 'he-white-lions', [], 3 + 2],
    ['lizardmen', 'lz-skink-champion', 'lz-terradons', [], 1 + 35],
    ['lizardmen', 'lz-skink-champion', 'lz-cold-one-riders', [], 1 + 1 + 10],
    ['orcs-and-goblins', 'og-boss-orc', 'og-orc-boar-boyz', [], 2 + 1 + 8],
    ['wood-elves', 'we-paladin', 'we-war-chariot', [], 76 + 2],
    ['orcs-and-goblins', 'og-boss-savage-orc', 'og-savage-boar-boyz', [], 1 + 8],
    ['bretonnia', 'br-commoner-champion', 'br-men-at-arms', [], 0],
    ['lizardmen', 'lz-skink-champion', 'lz-stegadon', [], 5],
    ['wood-elves', 'we-paladin', 'we-warhawk-riders', [], 20],
  ] as Array<[string, string, string, string[], number]>)('%s: %s with %s %j pays %d+%d', (army, champion, regiment, optionIds, extra) => {
    const r = led(army, champion, entry(regiment, { optionIds }))
    expect(championPoints(r)).toBe(findUnit(getArmy(army)!, champion)!.pointsPerModel + extra)
    expect(rules(r)).not.toContain('champion-regiment-unset')
    expect(rules(r).filter((x) => x.startsWith('champion-mount'))).toEqual([])
  })

  it('pays list prices, whatever the regiment pays', () => {
    // Night Goblins pay half a point for a shield; their Boss pays the list's 1.
    const goblins = entry('og-goblins', { optionIds: ['shield'] })
    expect(championPoints(led('orcs-and-goblins', 'og-boss-goblin', goblins))).toBe(15 + EQUIPMENT_LIST.shield.points)
  })

  it('swaps the piece the regiment swapped', () => {
    const dark = getArmy('dark-elves')!
    const unit = findUnit(dark, 'de-city-guard')!
    const crossbows = unit.options!.find((o) => o.id === 'rxbow')
    expect(crossbows).toBeDefined()
    expect(regimentKit({ unit, entry: entry('de-city-guard', { optionIds: ['rxbow'] }) })).toEqual(['light-armour', 'repeater-crossbow'])
  })

  it('follows the regiment when its kit changes, and the total includes it', () => {
    const army = getArmy('empire')!
    const before = led('empire', 'emp-paladin', entry('emp-halberdiers'))
    const after = { ...before, entries: before.entries.map((e) => (e.unitId === 'emp-halberdiers' ? { ...e, optionIds: ['shield'] } : e)) }
    // Ten shields and his own.
    expect(rosterTotalPoints(after.entries, army) - rosterTotalPoints(before.entries, army)).toBe(10 + 1)
  })

  it('warns until he has one, and only when there is one to pick', () => {
    expect(rules(roster('empire', [entry('emp-paladin'), entry('emp-halberdiers')]))).toContain('champion-regiment-unset')
    expect(rules(roster('empire', [entry('emp-paladin')]))).not.toContain('champion-regiment-unset')
    // Armed by his own page: nothing to copy.
    expect(rules(roster('undead', [entry('ud-wraith-paladin'), entry('ud-zombies')]))).not.toContain('champion-regiment-unset')
  })

  it('asks a daemon champion too when his regiment rides', () => {
    const list = (id: string) => rules(roster('chaos', [entry('ch-bloodletter-champion'), entry(id)]))
    expect(list('ch-bloodletters-juggernaut')).toContain('champion-regiment-unset')
    expect(list('ch-bloodletters')).not.toContain('champion-regiment-unset')
  })

  it('has no kit once the regiment is gone, and the choice does not come back for a copy', () => {
    const r = led('empire', 'emp-paladin', entry('emp-halberdiers'))
    const army = getArmy('empire')!
    const champion = findUnit(army, 'emp-paladin')!
    const alone = removeEntry(r, 'emp-halberdiers')
    expect(ledRegiment(alone.entries[0], champion, alone.entries, army)).toBeUndefined()
    expect(championKit(alone.entries[0], champion, alone.entries, army)).toEqual([])
    const copied = duplicateEntry(r, 'emp-paladin')
    expect(copied.entries.filter((e) => e.leadsEntryId)).toHaveLength(1)
  })

  it('two champions cannot pick the same regiment while another is free', () => {
    const base = roster('empire', [
      entry('a', { unitId: 'emp-paladin' }), entry('b', { unitId: 'emp-paladin' }), entry('emp-halberdiers'), entry('emp-swordsmen'),
    ])
    const army = getArmy('empire')!
    const pick = (r: Roster, champion: string, regiment: string) => selectRegiment(r, champion, army, regiment)
    const same = pick(pick(base, 'a', 'emp-halberdiers'), 'b', 'emp-halberdiers')
    expect(rules(same)).toContain('champion-shares-regiment')
    expect(rules(pick(same, 'b', 'emp-swordsmen'))).not.toContain('champion-shares-regiment')
  })

  it('is printed in both languages', () => {
    const r = led('empire', 'emp-paladin', entry('emp-halberdiers', { optionIds: ['shield'] }))
    expect(exportRosterText(r, getArmy('empire')!, 'en')).toContain('Kit of the regiment: Halberd, Shield (+3)')
    expect(exportRosterText(r, getArmy('empire')!, 'es')).toContain('Equipo del regimiento: Alabarda, Escudo (+3)')
  })
})

describe('a champion rides what his regiment rides', () => {
  it('gets on with the choice and off again', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const r = led('orcs-and-goblins', 'og-boss-orc', entry('og-orc-boar-boyz'), [entry('og-orc-boyz')])
    expect(r.entries[0].mountId).toBe('mount-war-boar')
    expect(selectRegiment(r, 'og-boss-orc', orcs, 'og-orc-boyz').entries[0].mountId).toBeUndefined()
    expect(selectRegiment(r, 'og-boss-orc', orcs, null).entries[0].mountId).toBeUndefined()
  })

  it('says so when he is on foot with riders, or mounted with foot', () => {
    const r = led('orcs-and-goblins', 'og-boss-orc', entry('og-orc-boar-boyz'), [entry('og-orc-boyz')])
    const change = (over: Partial<RosterEntry>) => ({ ...r, entries: r.entries.map((e, i) => (i === 0 ? { ...e, ...over } : e)) })
    expect(rules(change({ mountId: undefined }))).toContain('champion-mount-missing')
    expect(rules(change({ leadsEntryId: 'og-orc-boyz' }))).toContain('champion-mount-other-regiment')
  })

  it('an Undead Paladin may ride with cavalry or chariots, and may walk (No Muertos p.80)', () => {
    const undead = getArmy('undead')!
    const knight = findUnit(undead, 'ud-undead-knight-paladin')!
    const r = led('undead', 'ud-undead-knight-paladin', entry('ud-skeletal-cavalry'), [entry('ud-undead-chariot', { size: 1 }), entry('ud-zombies')])
    expect(r.entries[0].mountId).toBeUndefined()
    expect(rules(r)).not.toContain('champion-mount-missing')
    const mounts = (regiment: string) =>
      offeredMounts({ ...r.entries[0], leadsEntryId: regiment }, knight, r.entries, undead).map((m) => [m.id, m.points])
    expect(mounts('ud-skeletal-cavalry')).toEqual([['mount-skeletal-steed', 2]])
    expect(mounts('ud-undead-chariot')).toEqual([['mount-skeleton-chariot', 40]])
    expect(mounts('ud-zombies')).toEqual([])
    const scythed = { ...r.entries[0], leadsEntryId: 'ud-undead-chariot', mountId: 'mount-skeleton-chariot', optionIds: ['mount-skeleton-chariot-scythes'] }
    expect(entryPoints(scythed, undead, r.entries)).toBe(37 + 60)
  })
})

it('every champion can take the kit of every regiment he may lead', () => {
  for (const army of ARMIES) {
    for (const champion of army.units.filter((u) => u.takesRegimentKit)) {
      for (const id of champion.leads!) {
        const r = led(army.id, champion.id, entry(id))
        expect(rules(r).filter((x) => x.startsWith('champion-')), `${champion.id} with ${id}`).toEqual([])
        expect(championPoints(r), `${champion.id} with ${id}`).toBeGreaterThanOrEqual(champion.pointsPerModel)
      }
    }
  }
})
