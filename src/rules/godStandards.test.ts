import { describe, it, expect } from 'vitest'
import { validateRoster } from './validate'
import { getArmy } from '../data/armies'
import type { Roster, RosterEntry } from '../data/types'

// OLD-88, Reino del Caos p.60: the gods' standards (Banner of Wrath = Khorne, Banner of
// Ecstasy = Slaanesh, Cursed Banner = Tzeentch) go only to units whose army-list entry allows
// them, and a mortal unit only under a General bearing that god's Mark.
const chaos = getArmy('chaos')!
const WRATH = 'mi-banner-of-wrath'
const ECSTASY = 'mi-banner-of-ecstasy'
const CURSED = 'mi-cursed-banner'

const general = (mark?: string, unitId = 'ch-lord'): RosterEntry => ({
  id: 'gen', unitId, size: 1, optionIds: mark ? [mark] : [], magicItemIds: [], isGeneral: true,
})
const regiment = (unitId: string, standard: string, size = 10): RosterEntry => ({
  id: unitId, unitId, size, optionIds: ['standard-bearer'], magicItemIds: [], magicStandardId: standard,
})
const bsb = (unitId: string, banner: string): RosterEntry => ({
  id: unitId, unitId, size: 1, optionIds: [], magicItemIds: [banner],
})
const godViolations = (entries: RosterEntry[], lang: 'en' | 'es' = 'en') => {
  const roster: Roster = { id: 'r', name: 't', armyId: 'chaos', pointsLimit: 5000, entries }
  return validateRoster(roster, chaos, lang).filter((v) => v.rule === 'god-standard-not-allowed')
}

describe("gods' standards follow the General's Mark (god-standard-not-allowed)", () => {
  it('lets Chaos Warriors carry the Banner of Wrath under a General with the Mark of Khorne', () => {
    expect(godViolations([general('mark-khorne'), regiment('ch-warriors', WRATH)])).toHaveLength(0)
  })
  it('flags the Banner of Wrath under a General with another Mark, as a warning', () => {
    const v = godViolations([general('mark-slaanesh'), regiment('ch-warriors', WRATH)])
    expect(v).toHaveLength(1)
    expect(v[0].severity).toBe('warning')
    expect(v[0].entryId).toBe('ch-warriors')
  })
  it('flags it under a General with no Mark', () => {
    expect(godViolations([general(), regiment('ch-warriors', WRATH)])).toHaveLength(1)
  })
  it('flags it with no General at all', () => {
    expect(godViolations([regiment('ch-warriors', WRATH)])).toHaveLength(1)
  })
  it("counts a greater daemon or a named character as bearing his god's Mark", () => {
    expect(godViolations([general(undefined, 'ch-bloodthirster'), regiment('ch-warriors', WRATH)])).toHaveLength(0)
    expect(godViolations([general(undefined, 'ch-egrimm'), regiment('ch-marauders', CURSED)])).toHaveLength(0)
    expect(godViolations([general(undefined, 'ch-valnir'), regiment('ch-warriors', WRATH)])).toHaveLength(1)
  })
  it('gives Archaon, whose Mark is of no god, none of them', () => {
    expect(godViolations([general(undefined, 'ch-archaon'), regiment('ch-warriors', ECSTASY)])).toHaveLength(1)
  })
  it('applies the same rule to every Warlord-god unit', () => {
    for (const unitId of ['ch-knights', 'ch-swords-of-chaos-warriors', 'ch-swords-of-chaos-knights', 'ch-marauders', 'ch-marauder-horsemen']) {
      const size = unitId.includes('knights') ? 5 : 10
      expect(godViolations([general('mark-tzeentch'), regiment(unitId, CURSED, size)]), unitId).toHaveLength(0)
      expect(godViolations([general('mark-khorne'), regiment(unitId, CURSED, size)]), unitId).toHaveLength(1)
    }
  })
  it('lets Beastmen and Minotaurs carry any of them, whatever the General', () => {
    for (const unitId of ['ch-gors', 'ch-bestigors', 'ch-minotaurs']) {
      expect(godViolations([general('mark-khorne'), regiment(unitId, ECSTASY, 5)]), unitId).toHaveLength(0)
    }
  })
  it("ties daemon units to their own god's standard", () => {
    expect(godViolations([general('mark-slaanesh'), regiment('ch-bloodletters', WRATH)])).toHaveLength(0)
    expect(godViolations([general('mark-slaanesh'), regiment('ch-bloodletters', ECSTASY)])).toHaveLength(1)
    expect(godViolations([general('mark-khorne'), regiment('ch-daemonettes', ECSTASY)])).toHaveLength(0)
    expect(godViolations([general('mark-khorne'), regiment('ch-pink-horrors', CURSED)])).toHaveLength(0)
    expect(godViolations([general('mark-khorne'), regiment('ch-plaguebearers', CURSED)])).toHaveLength(1)
  })
  it('gives none to the chariots and the Dragon Ogres', () => {
    for (const unitId of ['ch-chariot', 'ch-marauder-chariot', 'ch-beast-chariot', 'ch-dragon-ogres']) {
      const size = unitId === 'ch-dragon-ogres' ? 3 : 1
      expect(godViolations([general('mark-khorne'), regiment(unitId, WRATH, size)]), unitId).toHaveLength(1)
    }
  })
  it("ties the Chaos Battle Standard Bearer's banner to the General's Mark", () => {
    expect(godViolations([general('mark-khorne'), bsb('ch-battle-standard', WRATH)])).toHaveLength(0)
    expect(godViolations([general('mark-tzeentch'), bsb('ch-battle-standard', WRATH)])).toHaveLength(1)
  })
  it('lets the Beastman Battle Standard Bearer carry any of them', () => {
    expect(godViolations([general(undefined, 'ch-beastlord'), bsb('ch-beast-battle-standard', CURSED)])).toHaveLength(0)
  })
  it('gives none to a Daemonic Battle Standard Bearer', () => {
    expect(godViolations([general('mark-khorne'), bsb('ch-daemon-bsb', WRATH)])).toHaveLength(1)
  })
  it('leaves ordinary magic standards alone', () => {
    expect(godViolations([general(), regiment('ch-chariot', 'mi-banner-of-war', 1)])).toHaveLength(0)
  })
  it('tells a daemon unit it needs its own god, and a unit with no access that its list forbids it', () => {
    const [own] = godViolations([general('mark-slaanesh'), regiment('ch-bloodletters', ECSTASY)])
    expect(own.message).toBe("Bloodletters of Khorne: may only carry its own god's standard; Banner of Ecstasy belongs to another god.")
    const [none] = godViolations([general('mark-khorne'), regiment('ch-chariot', WRATH, 1)], 'es')
    expect(none.message).toContain('su lista de ejército no le permite llevar Pabellón de la Ira')
  })
  it('stays silent where the banner is already illegal for that carrier', () => {
    // A character who is no BSB already gets magic-items-banner-bsb for it.
    expect(godViolations([general('mark-tzeentch'), bsb('ch-lord', WRATH)])).toHaveLength(0)
    // A unit with no magic standard at all already gets magic-standard-not-allowed.
    expect(godViolations([general('mark-tzeentch'), regiment('ch-ungors', WRATH)])).toHaveLength(0)
  })
  it('names the Mark the General needs, in both languages', () => {
    const [en] = godViolations([general('mark-slaanesh'), regiment('ch-warriors', WRATH)], 'en')
    const [es] = godViolations([general('mark-slaanesh'), regiment('ch-warriors', WRATH)], 'es')
    expect(en.message).toContain('Mark of Khorne')
    expect(es.message).toContain('Marca de Khorne')
  })
})
