import { describe, it, expect } from 'vitest'
import { ARMIES, getArmy } from './index'
import { MAGIC_LORES } from '../lores'
import { validateRoster } from '../../rules/validate'
import { effectiveStatLine, entryPoints, magicStandardPoints } from '../../rules/points'
import { eligibleMagicStandards } from '../../rules/entryView'
import { RULE_PHRASE_ES } from '../../i18n/rulePhrases'
import type { MountOption, Roster, RosterEntry, StatLine, UnitProfile } from '../types'

// OLD-73 (1/3): profile and data corrections found while verifying OLD-67 to
// OLD-71. Every row below was read on the scanned book; the page is cited next
// to it. Movement is stored in inches (Spanish centimetres through MOVEMENT_CM).

const unitOf = (armyId: string, unitId: string): UnitProfile => {
  const u = getArmy(armyId)!.units.find((x) => x.id === unitId)
  if (!u) throw new Error(`${armyId}/${unitId} not found`)
  return u
}

/** Every mount option with this id, across the whole army (one constant is shared by many units). */
const mountsWithId = (armyId: string, mountId: string): MountOption[] =>
  getArmy(armyId)!.units.flatMap((u) => (u.mounts ?? []).filter((m) => m.id === mountId))

const line = (m: number, ws: number, bs: number, s: number, t: number, w: number, i: number, a: number, ld: number): StatLine => ({
  M: m, WS: ws, BS: bs, S: s, T: t, W: w, I: i, A: a, Ld: ld,
})

describe('OLD-73 corrected profiles', () => {
  // Reino del Caos p.109: "Tuskgor 18 3 0 4 4 2 2 1 3" (18cm = 7").
  it('Beastman Chariot Tuskgors print the book row', () => {
    const p = unitOf('chaos', 'ch-beast-chariot').profiles!.find((x) => x.name === '2 Tuskgors')!
    expect(p.statLine).toEqual(line(7, 3, 0, 4, 4, 2, 2, 1, 3))
  })

  // Reino del Caos p.76 and p.103: "Corcel del Caos 20 4 0 4 4 1 4 1 5" (20cm = 8").
  describe('Chaos Steed', () => {
    const steed = line(8, 4, 0, 4, 4, 1, 4, 1, 5)
    it('the character mount', () => {
      const found = mountsWithId('chaos', 'mount-chaos-steed')
      expect(found.length).toBeGreaterThan(0)
      for (const m of found) expect(m.statLine).toEqual(steed)
    })
    it.each(['ch-knights', 'ch-swords-of-chaos-knights'])('%s steed', (id) => {
      expect(unitOf('chaos', id).mount!.statLine).toEqual(steed)
    })
    it('the Chaos Chariot team', () => {
      const p = unitOf('chaos', 'ch-chariot').profiles!.find((x) => x.name === '2 Chaos Steeds')!
      expect(p.statLine).toEqual(steed)
    })
  })

  // No Muertos pp.59, 79, 80: "Corcel Esquelético 20 2 0 3 3 1 2 1 5".
  describe('Undead (1995) Skeletal Steed', () => {
    const steed = line(8, 2, 0, 3, 3, 1, 2, 1, 5)
    it('the Skeletal Steed mount', () => {
      const found = mountsWithId('undead', 'mount-skeletal-steed')
      expect(found.length).toBeGreaterThan(0)
      for (const m of found) expect(m.statLine).toEqual(steed)
    })
    it('the mount that keeps the Nightmare id is the same steed, labelled as the book does, without fear', () => {
      const found = mountsWithId('undead', 'mount-nightmare')
      expect(found.length).toBeGreaterThan(0)
      for (const m of found) {
        expect(m.statLine).toEqual(steed)
        expect(m.name).toBe('Skeletal Steed')
        expect(m.nameEs).toBe('Corcel Esquelético')
        expect(m.specialRules ?? []).not.toContain('Causes fear')
      }
    })
    it('generic vampires ride it, and their tags say so', () => {
      for (const id of ['ud-general-vampire-lord', 'ud-vampire']) {
        const u = unitOf('undead', id)
        expect(u.mounts![0].id).toBe('mount-nightmare')
        expect(u.mounts![0].name).toBe('Skeletal Steed')
        expect(u.specialRules, id).toContain('May ride a Skeletal Steed (+2), a monster or a Skeleton Chariot (+60 scythed / +40 plain)')
        expect(u.specialRules!.some((r) => /Nightmare/.test(r)), id).toBe(false)
      }
      expect(RULE_PHRASE_ES['May ride a Nightmare (+2), a monster or a Skeleton Chariot (+60 scythed / +40 plain)']).toBeUndefined()
    })
    it('Skeletal Cavalry and the Undead Chariot team', () => {
      expect(unitOf('undead', 'ud-skeletal-cavalry').mount!.statLine).toEqual(steed)
      const p = unitOf('undead', 'ud-undead-chariot').profiles!.find((x) => x.name === '2 Skeletal Steeds')!
      expect(p.statLine).toEqual(steed)
    })
    it('a saved roster keeps the steed price', () => {
      const e: RosterEntry = { id: 'e', unitId: 'ud-vampire', size: 1, optionIds: [], mountId: 'mount-nightmare', magicItemIds: [] }
      const bare: RosterEntry = { ...e, mountId: undefined }
      expect(entryPoints(e, getArmy('undead')!, []) - entryPoints(bare, getArmy('undead')!, [])).toBe(2)
    })
  })

  // Condes Vampiro pp.58 and 62: "Pesadilla 20 2 0 3 3 1 2 1 5". Owner decision: Ld 5 wins over Manfred's p.73 (Ld 4).
  describe('Vampire Counts Nightmare', () => {
    const nightmare = line(8, 2, 0, 3, 3, 1, 2, 1, 5)
    it('the Nightmare mount keeps its name and id', () => {
      const found = mountsWithId('vampire-counts', 'mount-nightmare')
      expect(found.length).toBeGreaterThan(0)
      for (const m of found) {
        expect(m.statLine).toEqual(nightmare)
        expect(m.name).toBe('Nightmare')
        expect(m.nameEs).toBe('Pesadilla')
      }
    })
    // The Hellsteed was removed in OLD-74 (no book prints it); see old74Rules.test.ts.
    it("Manfred's Nightmare uses Ld 5 too", () => {
      const p = unitOf('vampire-counts', 'vc-manfred-von-carstein').profiles!.find((x) => x.name === 'Nightmare')!
      expect(p.statLine).toEqual(nightmare)
    })
  })
})

// Elfos Silvanos p.66 and p.68: Treemen are a Regiment-section entry, "hasta un
// Hombre Árbol por cada 1.000 puntos", with no ceiling, and "no es necesario
// organizar a los Hombres Árbol en unidades".
describe('Wood Elves Treemen (OLD-73)', () => {
  const army = getArmy('wood-elves')!
  const treeman = unitOf('wood-elves', 'we-treeman')
  const entry = (id: string, unitId: string, size = 1): RosterEntry => ({ id, unitId, size, optionIds: [], magicItemIds: [] })
  const roster = (pointsLimit: number, entries: RosterEntry[]): Roster => ({ id: 'r', name: 't', armyId: 'wood-elves', pointsLimit, entries })
  const trees = (n: number) => Array.from({ length: n }, (_, i) => entry(`t${i}`, 'we-treeman'))
  const general = entry('g', army.units.find((u) => u.canBeGeneral)!.id)
  const ratio = (r: Roster) => validateRoster(r, army, 'en').filter((v) => v.rule === 'unit-ratio-max')

  it('is a regiment, with the tag and cap the book prints', () => {
    expect(treeman.role).toBe('regiment')
    expect(treeman.specialRules).toContain('0-1 per 1,000 pts')
    expect(treeman.specialRules).not.toContain('0-1 per 1,000 pts (max 3)')
    expect(RULE_PHRASE_ES['0-1 per 1,000 pts']).toBe('0-1 por cada 1.000 pts')
    const cap = army.selectionRules!.ratioCaps!.find((c) => c.unitId === 'we-treeman')!
    expect(cap.perPoints).toBe(1000)
    expect(cap.absoluteMax).toBeUndefined()
  })

  it('allows two Treemen at 2,000 points and warns on a third', () => {
    expect(ratio(roster(2000, [general, ...trees(2)]))).toHaveLength(0)
    expect(ratio(roster(2000, [general, ...trees(3)]))).toHaveLength(1)
  })

  it('allows five Treemen at 5,000 points, and no more', () => {
    expect(ratio(roster(5000, [general, ...trees(5)]))).toHaveLength(0)
    expect(ratio(roster(5000, [general, ...trees(6)]))).toHaveLength(1)
  })

  it('counts the models when the Treemen are taken as one entry', () => {
    expect(ratio(roster(2000, [general, entry('t', 'we-treeman', 2)]))).toHaveLength(0)
    expect(ratio(roster(2000, [general, entry('t', 'we-treeman', 3)]))).toHaveLength(1)
  })

  it('a single Treeman raises no unit-size finding and gets no command group', () => {
    const v = validateRoster(roster(2000, [general, entry('t', 'we-treeman')]), army, 'en')
    expect(v.filter((x) => x.rule === 'min-size' || x.rule === 'max-size')).toEqual([])
    expect(treeman.noCommand).toBe(true)
    expect((treeman.options ?? []).map((o) => o.id)).not.toContain('standard')
    expect((treeman.options ?? []).map((o) => o.id)).not.toContain('musician')
  })
})

// Orcos y Goblins p.92: Gorfang may be taken "como un Gran Jefe o Señor de la
// Guerra Orco"; the page still prints "hasta dos objetos mágicos".
describe('Gorfang Rotgut (OLD-73)', () => {
  it('can be the General and keeps two magic items', () => {
    const g = unitOf('orcs-and-goblins', 'og-gorfang')
    expect(g.canBeGeneral).toBe(true)
    const r: Roster = {
      id: 'r', name: 't', armyId: 'orcs-and-goblins', pointsLimit: 2000,
      entries: [{ id: 'g', unitId: 'og-gorfang', size: 1, optionIds: [], magicItemIds: [], isGeneral: true }],
    }
    expect(validateRoster(r, getArmy('orcs-and-goblins')!, 'en').filter((v) => v.rule === 'invalid-general')).toEqual([])
    expect(g.characterRank).toBe('hero')
  })
})

// OLD-77: Chaos prices checked against Reino del Caos pp.100-120. Base costs were
// right; the command groups, chariot crew kit and daemonic standard bearers were
// not, and a few options and one unit were missing.
describe('OLD-77 Chaos prices', () => {
  const chaos = getArmy('chaos')!
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({
    id: `e-${unitId}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra,
  })
  const pts = (e: RosterEntry) => entryPoints(e, chaos, [])
  const findings = (entries: RosterEntry[]) => {
    const roster: Roster = { id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries }
    return validateRoster(roster, chaos, 'en').map((v) => v.rule)
  }

  // p.103: "por el mismo valor en puntos que un guerrero normal, no debe invertirse
  // ningún punto adicional".
  it('Chaos Warriors and Knights pay one equipped model for a standard or a musician', () => {
    expect(pts(entry('ch-warriors', { size: 10, optionIds: ['standard', 'musician'] }))).toBe(12 * 24)
    expect(pts(entry('ch-warriors', { size: 10, optionIds: ['chaos-armour', 'shield', 'standard'] }))).toBe(11 * 32)
    expect(pts(entry('ch-knights', { size: 5, optionIds: ['standard', 'musician'] }))).toBe(7 * 66)
  })

  it('Marauders still pay double (p.104)', () => {
    expect(pts(entry('ch-marauders', { size: 10, optionIds: ['standard'] }))).toBe(12 * 12)
  })

  // p.114, p.115, p.117: the daemonic cavalry print their command prices outright.
  it.each([
    ['ch-bloodletters-juggernaut', 90, 110],
    ['ch-plague-riders', 105, 135],
    ['ch-mounted-daemonettes', 60, 95],
  ])('%s: %d a model, standard and musician %d each, one unit only', (id, ppm, command) => {
    expect(pts(entry(id, { size: 3 }))).toBe(3 * ppm)
    expect(pts(entry(id, { size: 3, optionIds: ['standard', 'musician'] }))).toBe(3 * ppm + 2 * command)
    expect(unitOf('chaos', id).max).toBe(1)
    expect(unitOf('chaos', id).minSize).toBe(1)
  })

  it('foot daemons keep the doubled command (40, 60, 70, 70)', () => {
    for (const [id, cost] of [['ch-bloodletters', 40], ['ch-plaguebearers', 60], ['ch-pink-horrors', 70], ['ch-daemonettes', 70]] as const) {
      expect(pts(entry(id, { size: 5, optionIds: ['standard'] })) - pts(entry(id, { size: 5 })), id).toBe(cost)
    }
    expect(unitOf('chaos', 'ch-daemonettes').options?.some((o) => o.id === 'steed-of-slaanesh')).toBe(false)
  })

  // pp.104, 109: crew kit "+2 puntos por tripulante", two crewmen per chariot.
  it('chariot crew kit is charged for both crewmen', () => {
    expect(pts(entry('ch-chariot', { optionIds: ['two-hand', 'shield', 'chaos-armour'] }))).toBe(122 + 2 * (2 + 1 + 7))
    expect(pts(entry('ch-chariot', { optionIds: ['scythed-wheels'] }))).toBe(142)
    expect(pts(entry('ch-beast-chariot', { optionIds: ['halberd', 'light-armour'] }))).toBe(88 + 2 * (2 + 2))
    expect(pts(entry('ch-marauder-chariot', { optionIds: ['flail', 'light-armour', 'shield'] }))).toBe(80 + 2 * (1 + 2 + 1))
  })

  // p.113: one row and one price per god, and the mounts of their regiments.
  it.each([
    ['ch-daemon-bsb', 110, 'mount-juggernaut', 70],
    ['ch-daemon-bsb-nurgle', 120, 'mount-beast-of-nurgle', 75],
    ['ch-daemon-bsb-tzeentch', 125, undefined, 0],
    ['ch-daemon-bsb-slaanesh', 125, 'mount-steed-of-slaanesh', 15],
  ])('%s costs %d, mount %s +%d', (id, cost, mountId, mountCost) => {
    expect(pts(entry(id))).toBe(cost)
    const u = unitOf('chaos', id)
    expect(u.mounts?.map((m) => m.id)).toEqual(mountId ? [mountId] : undefined)
    if (mountId) {
      expect(u.mounts![0].requiresOption).toBeUndefined()
      expect(pts(entry(id, { mountId }))).toBe(cost + mountCost)
    }
  })

  it('the army takes one Daemonic Battle Standard Bearer, whichever god', () => {
    expect(findings([entry('ch-daemon-bsb'), entry('ch-daemon-bsb-slaanesh')])).toContain('unit-group-max')
  })

  // pp.106-107: "Escudo (+1), Armadura Ligera (+2) o Armadura Pesada (+3)".
  it.each(['ch-beastlord', 'ch-beast-chieftain', 'ch-beast-battle-standard'])('%s may buy heavy armour (+3)', (id) => {
    const heavy = unitOf('chaos', id).options?.find((o) => o.id === 'heavy-armour')
    expect(heavy?.pointsPerModel).toBe(3)
    expect(heavy?.exclusiveGroup).toBe('armour')
  })

  // p.83 "Juggernaut 18 3 0 5 5 3 2 2 10"; p.87 "Disco Volador 30 3 0 3 3 1 3 1 10".
  it('the Juggernaut and the Disc print the bestiary rows', () => {
    for (const m of mountsWithId('chaos', 'mount-juggernaut')) expect(m.statLine).toEqual(line(7, 3, 0, 5, 5, 3, 2, 2, 10))
    expect(unitOf('chaos', 'ch-bloodletters-juggernaut').mount!.statLine).toEqual(line(7, 3, 0, 5, 5, 3, 2, 2, 10))
    for (const m of mountsWithId('chaos', 'mount-disc')) expect(m.statLine).toEqual(line(12, 3, 0, 3, 3, 1, 3, 1, 10))
  })

  // p.120, the Grey Infernal monster table.
  it.each([
    ['ch-hippogriff', line(8, 5, 0, 6, 5, 5, 6, 3, 8)],
    ['ch-manticore', line(6, 6, 0, 7, 7, 5, 4, 4, 8)],
    ['ch-winged-serpent', line(6, 5, 0, 5, 6, 4, 4, 3, 5)],
    ['ch-great-dragon', line(6, 7, 0, 7, 7, 8, 7, 8, 8)],
  ])('%s prints the p.120 row', (id, stats) => {
    expect(unitOf('chaos', id).statLine).toEqual(stats)
  })

  // p.113 allows only its god's War Standard, and those standards are not in the
  // item data yet, so any item it takes is over its allowance.
  it.each(['ch-daemon-bsb', 'ch-daemon-bsb-nurgle', 'ch-daemon-bsb-tzeentch', 'ch-daemon-bsb-slaanesh'])(
    '%s may carry no magic items',
    (id) => {
      expect(unitOf('chaos', id).magicItemSlots).toBe(0)
      expect(unitOf('chaos', id).allowedMagicItems).toEqual([])
      const rules = findings([entry('ch-lord'), entry(id, { magicItemIds: ['mi-banner-of-war'] })])
      expect(rules).toContain('magic-items-count')
      expect(rules).toContain('magic-items-not-allowed')
    },
  )
})

describe('Reino del Caos pp.113-117: daemonic Paladins and unit casting', () => {
  const chaos = getArmy('chaos')!
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({
    id: `e-${unitId}-${extra.id ?? ''}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra,
  })
  const findings = (entries: RosterEntry[]) => {
    const roster: Roster = { id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries }
    return validateRoster(roster, chaos, 'en').map((v) => v.rule)
  }
  const regiment = (unitId: string, id = '') => entry(unitId, { id, size: 5 })

  // The foot price, and the mounted unit's price as foot + the unit's mount.
  it.each([
    ['ch-bloodletter-champion', 60, 'mount-juggernaut', 130],
    ['ch-plaguebearer-champion', 70, 'mount-beast-of-nurgle', 145],
    ['ch-daemonette-champion', 75, 'mount-steed-of-slaanesh', 100],
  ])('%s costs %d on foot and %d mounted', (id, foot, mountId, mounted) => {
    expect(entryPoints(entry(id), chaos, [])).toBe(foot)
    expect(entryPoints(entry(id, { mountId }), chaos, [])).toBe(mounted)
  })

  it('the Pink Horror Champion costs 75 and has no mount', () => {
    expect(entryPoints(entry('ch-pink-horror-champion'), chaos, [])).toBe(75)
    expect(unitOf('chaos', 'ch-pink-horror-champion').mounts).toBeUndefined()
  })

  it.each([
    ['ch-bloodletter-champion', line(4, 6, 6, 5, 3, 1, 7, 3, 10)],
    ['ch-plaguebearer-champion', line(4, 6, 6, 5, 3, 1, 7, 3, 10)],
    ['ch-pink-horror-champion', line(4, 6, 6, 5, 3, 1, 7, 3, 10)],
    ['ch-daemonette-champion', line(4, 7, 6, 5, 3, 1, 7, 4, 10)],
  ])('%s prints the book profile, is a champion and carries no magic items', (id, stats) => {
    const u = unitOf('chaos', id)
    expect(u.statLine).toEqual(stats)
    expect(u.characterRank).toBe('champion')
    expect(u.magicItemSlots).toBe(0)
    expect(u.allowedMagicItems).toEqual([])
  })

  it('a Paladin needs a unit of his daemon type', () => {
    expect(findings([entry('ch-lord'), entry('ch-bloodletter-champion')])).toContain('champion-no-regiment')
    expect(findings([entry('ch-bloodthirster'), regiment('ch-bloodletters'), entry('ch-bloodletter-champion')])).not.toContain('champion-no-regiment')
    expect(findings([entry('ch-bloodthirster'), regiment('ch-bloodletters-juggernaut'), entry('ch-bloodletter-champion')])).not.toContain('champion-no-regiment')
  })

  it('a Daemonic Battle Standard Bearer needs a unit of his daemon type', () => {
    expect(findings([entry('ch-keeper-of-secrets'), entry('ch-daemon-bsb-slaanesh')])).toContain('champion-no-regiment')
    expect(findings([entry('ch-keeper-of-secrets'), regiment('ch-mounted-daemonettes'), entry('ch-daemon-bsb-slaanesh')])).not.toContain('champion-no-regiment')
  })

  // p.113: "una unidad de Desangradores podría incluir a un Desangrador Portaestandarte de
  // Batalla o a un Paladín Desangrador, pero no a ambos".
  it('one officer per unit: a Paladin or the Battle Standard Bearer, not both', () => {
    const god = entry('ch-bloodthirster')
    const one = regiment('ch-bloodletters', 'a')
    const two = regiment('ch-bloodletters', 'b')
    expect(findings([god, one, entry('ch-bloodletter-champion')])).not.toContain('champion-shares-regiment')
    expect(findings([god, one, entry('ch-daemon-bsb')])).not.toContain('champion-shares-regiment')
    expect(findings([god, one, entry('ch-bloodletter-champion'), entry('ch-daemon-bsb')])).toContain('champion-shares-regiment')
    expect(findings([god, one, two, entry('ch-bloodletter-champion'), entry('ch-daemon-bsb')])).not.toContain('champion-shares-regiment')
    expect(findings([god, one, two, entry('ch-bloodletter-champion', { id: '1' }), entry('ch-bloodletter-champion', { id: '2' }), entry('ch-daemon-bsb')])).toContain('champion-shares-regiment')
  })

  // p.115: "Una unidad de Portadores de Plaga o Jinetes de Plaga tiene un nivel de magia".
  it.each(['ch-plaguebearers', 'ch-plague-riders'])('%s casts from the Nurgle deck as a unit', (id) => {
    expect(unitOf('chaos', id).lores).toEqual(['nurgle'])
    expect(unitOf('chaos', id).specialRules).toContain('Unit casts as a wizard (level by unit size: 1-5=L1, 6-10=L2, 11-15=L3, 16+=L4)')
  })
})

// Reino del Caos p.118: "Si el General es un Señor de la Guerra Hombre Bestia, el ejército puede
// incluir cualquier número de unidades de Arpías. En los demás casos ... tan sólo ... una unidad".
describe('Reino del Caos p.118: Harpy units', () => {
  const chaos = getArmy('chaos')!
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({
    id: `e-${unitId}-${extra.id ?? ''}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra,
  })
  const harpies = (id: string) => entry('ch-harpies', { id, size: 5 })
  const findings = (entries: RosterEntry[]) => {
    const roster: Roster = { id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries }
    return validateRoster(roster, chaos, 'en').map((v) => v.rule)
  }

  it('one unit is fine under any General', () => {
    expect(findings([entry('ch-lord', { isGeneral: true }), harpies('a')])).not.toContain('unit-max')
  })

  it('a second unit is over the limit unless a Beastman Warlord is the General', () => {
    expect(findings([entry('ch-lord', { isGeneral: true }), harpies('a'), harpies('b')])).toContain('unit-max')
    expect(findings([entry('ch-lord', { isGeneral: true }), entry('ch-beastlord'), harpies('a'), harpies('b')])).toContain('unit-max')
  })

  it.each(['ch-beastlord', 'ch-beast-chieftain', 'ch-beast-shaman', 'ch-khazrak', 'ch-gorthor'])(
    'any number of units with %s as the General',
    (general) => {
      expect(findings([entry(general, { isGeneral: true }), harpies('a'), harpies('b'), harpies('c')])).not.toContain('unit-max')
    },
  )

  it('the limit has a Spanish rule phrase', () => {
    const tag = '0-1 unit, any number if the General is a Beastman Warlord'
    expect(unitOf('chaos', 'ch-harpies').specialRules).toContain(tag)
    expect(RULE_PHRASE_ES[tag]).toBeDefined()
  })
})

// Reino del Caos p.107: "tan sólo puede incluirse un Portaestandarte de Batalla Hombre Bestia en el
// ejército, y sólo si el General es un Caudillo o Shaman Hombre Bestia".
describe('Reino del Caos p.107: Beastman Battle Standard Bearer needs a Beastman General', () => {
  const chaos = getArmy('chaos')!
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({
    id: `e-${unitId}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra,
  })
  const findings = (entries: RosterEntry[]) => {
    const roster: Roster = { id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries }
    return validateRoster(roster, chaos, 'es')
  }
  const bsb = entry('ch-beast-battle-standard')

  it('warns under a Chaos Lord, even with a Beastman Chieftain in the army', () => {
    const got = findings([entry('ch-lord', { isGeneral: true }), entry('ch-beast-chieftain'), bsb])
    const warning = got.find((v) => v.rule === 'unit-requires')
    expect(warning?.message).toBe('Portaestandarte de Batalla Hombre Bestia: el General debe ser un Caudillo o Shaman Hombre Bestia.')
  })

  it.each(['ch-beastlord', 'ch-beast-chieftain', 'ch-beast-shaman', 'ch-khazrak', 'ch-gorthor'])(
    'is allowed with %s as the General',
    (general) => {
      const bsbWarnings = findings([entry(general, { isGeneral: true }), bsb]).filter(
        (v) => v.rule === 'unit-requires' && v.message.startsWith('Portaestandarte de Batalla Hombre Bestia'),
      )
      expect(bsbWarnings).toEqual([])
    },
  )
})


// Reino del Caos pp.102 and 107 print the same limits for both bearers: "puede poseer un sólo objeto
// mágico" and "no puede ser el General del ejército". p.102 adds "sólo si el General es un Paladín o
// un Hechicero del Caos" for the Chaos one.
describe('Reino del Caos pp.102 and 107: the Chaos and Beastman Battle Standard Bearers', () => {
  const chaos = getArmy('chaos')!
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({
    id: `e-${unitId}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra,
  })
  const findings = (entries: RosterEntry[]) =>
    validateRoster({ id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries }, chaos, 'es')
  const needsGeneral = (general: string) =>
    findings([entry(general, { isGeneral: true }), entry('ch-battle-standard')])
      .map((v) => v.message)
      .filter((m) => m.startsWith('Portaestandarte de Batalla del Caos: el General debe ser'))

  it.each([['ch-battle-standard', 'ch-lord'], ['ch-beast-battle-standard', 'ch-beastlord']])(
    '%s carries one magic item and is never the General',
    (id, general) => {
      const rulesWith = (magicItemIds: string[]) =>
        findings([entry(general, { isGeneral: true }), entry(id, { magicItemIds })]).map((v) => v.rule)
      expect(rulesWith(['mi-banner-of-war'])).not.toContain('magic-items-count')
      expect(rulesWith(['mi-banner-of-war', 'mi-sword-of-hellfire'])).toContain('magic-items-count')
      expect(findings([entry(id, { isGeneral: true })]).map((v) => v.rule)).toContain('invalid-general')
    },
  )

  it.each(['ch-lord', 'ch-hero', 'ch-champion', 'ch-sorcerer', 'ch-archaon', 'ch-valnir', 'ch-dechala', 'ch-egrimm'])(
    'the Chaos bearer is allowed with %s as the General',
    (general) => expect(needsGeneral(general)).toEqual([]),
  )

  it.each(['ch-beastlord', 'ch-daemon-prince', 'ch-bloodthirster', 'ch-azazel'])(
    'the Chaos bearer is not allowed with %s as the General',
    (general) => expect(needsGeneral(general)).toHaveLength(1),
  )
})

// Army lists that let a regiment take its standard bearer, its musician or both
// at the price of an ordinary model, where the app charged double.
describe('command models at the price of an ordinary model', () => {
  const pts = (armyId: string, unitId: string, size: number, optionIds: string[]) =>
    entryPoints({ id: 'e', unitId, size, optionIds, magicItemIds: [] }, getArmy(armyId)!, [])

  // Bretonnia printed p.58 (English): "Knight units are permitted to include a standard
  // bearer and/or musician at no extra cost. The points value of the model is the same
  // as an ordinary Knight of that type."
  it.each([
    ['br-grail-knights', 45],
    ['br-questing-knights', 41],
    ['br-knights-of-the-realm', 39],
    ['br-knights-errant', 32],
  ])('Bretonnian %s pay one Knight each', (unitId, model) => {
    expect(pts('bretonnia', unitId, 5, ['standard', 'musician'])).toBe(7 * model)
  })

  it('Bretonnian commoners still pay double (p.58)', () => {
    const maa = getArmy('bretonnia')!.units.find((u) => u.id === 'br-men-at-arms')!
    expect(pts('bretonnia', 'br-men-at-arms', 10, ['standard'])).toBe(12 * maa.pointsPerModel)
  })

  // Altos Elfos printed p.76: "pueden incluir un portaestandarte y/o un músico por el
  // mismo coste que un guerrero normal (en vez del doble como es habitual)".
  it('White Lions pay one equipped Lion each', () => {
    expect(pts('high-elves', 'he-white-lions', 10, ['standard', 'musician'])).toBe(12 * 16)
    expect(pts('high-elves', 'he-white-lions', 10, ['shield', 'standard'])).toBe(11 * 17)
  })

  // Altos Elfos printed p.75: the standard bearer "tendrá el mismo valor en puntos que un
  // Príncipe Dragonero normal (no el doble como es habitual)". The musician is not
  // named, so he keeps the usual double.
  it('Dragon Princes pay one Prince for the standard and two for the musician', () => {
    expect(pts('high-elves', 'he-dragon-princes', 5, ['standard'])).toBe(6 * 43)
    expect(pts('high-elves', 'he-dragon-princes', 5, ['standard', 'musician'])).toBe(8 * 43)
  })
})

// Altos Elfos printed p.75, Estandarte de Caledor: "Los Príncipes Dragoneros deben incluir
// siempre un portaestandarte" and "pueden adquirir un estandarte mágico por la mitad del
// coste habitual indicado en la carta de objeto mágico".
describe('Dragon Princes: the Standard of Caledor', () => {
  const he = getArmy('high-elves')!
  const princes = he.units.find((u) => u.id === 'he-dragon-princes')!
  const banner = eligibleMagicStandards(princes, he).find((b) => b.points % 2 === 0)!
  const entry = (extra: Partial<RosterEntry>): RosterEntry => ({
    id: 'e', unitId: 'he-dragon-princes', size: 5, optionIds: ['standard'], magicItemIds: [], ...extra,
  })
  const rules = (e: RosterEntry) =>
    validateRoster({ id: 'r', name: 'r', armyId: 'high-elves', pointsLimit: 0, entries: [e] }, he, 'en').map((v) => v.rule)

  it('may carry a magic standard, at half its card value', () => {
    expect(banner).toBeDefined()
    expect(entryPoints(entry({ magicStandardId: banner.id }), he, [])).toBe(6 * 43 + banner.points / 2)
    expect(magicStandardPoints(princes, banner)).toBe(banner.points / 2)
  })

  it('other High Elf regiments pay the full card value', () => {
    const helms = he.units.find((u) => u.id === 'he-silver-helms')!
    expect(magicStandardPoints(helms, banner)).toBe(banner.points)
  })

  it('warns when the unit has no standard bearer', () => {
    expect(rules(entry({ optionIds: [] }))).toContain('standard-required')
    expect(rules(entry({}))).not.toContain('standard-required')
  })
})

// Review of 2026-12-21: every army compared with its scanned book. Each row is the printed
// value and its printed page.
describe('review 2026-12-21: corrected prices', () => {
  const total = (armyId: string, unitId: string, size: number, optionIds: string[] = []) =>
    entryPoints({ id: 'e', unitId, size, optionIds, magicItemIds: [] }, getArmy(armyId)!, [])

  it.each([
    ['empire', 'emp-wizard', 1, ['wizard-l2'], 118, 'Imperio p.58'],
    ['empire', 'emp-wizard', 1, ['wizard-l3'], 190, 'Imperio p.58'],
    ['empire', 'emp-wizard', 1, ['wizard-l4'], 287, 'Imperio p.58'],
    ['empire', 'emp-halflings', 10, ['bow'], 45, 'Imperio p.64'],
    ['empire', 'emp-halflings', 10, ['spear'], 40, 'Imperio p.64'],
    ['undead', 'ud-general-great-necromancer', 1, ['wizard-l4'], 410, 'No Muertos p.79'],
    ['wood-elves', 'we-wild-rider-knights', 5, ['longbow'], 165, 'Elfos Silvanos p.66'],
    ['wood-elves', 'we-war-chariot', 1, ['spear'], 77, 'Elfos Silvanos p.66'],
    ['vampire-counts', 'vc-vampire-count', 1, ['nightmare-barding'], 189, 'Condes Vampiro p.62'],
    ['chaos-dwarfs', 'cd-hobgoblin-archers', 10, [], 55, 'Enanos del Caos p.60'],
    ['skaven', 'sk-stormvermin', 10, ['shield'], 105, 'Skaven p.63'],
    ['skaven', 'sk-sewer-runners', 10, ['slings'], 130, 'Skaven p.64'],
    ['skaven', 'sk-slaves', 10, ['shield', 'slings'], 35, 'Skaven p.65'],
    ['orcs-and-goblins', 'og-savage-boar-boyz', 5, ['spears', 'bow'], 155, 'Orcos y Goblins p.82'],
    ['orcs-and-goblins', 'og-orc-boar-boyz', 5, ['spears'], 145, 'Orcos y Goblins p.82'],
    ['orcs-and-goblins', 'og-goblin-wolf-riders', 5, ['spears', 'light-armour'], 60, 'Orcos y Goblins p.82'],
    ['orcs-and-goblins', 'og-goblins', 10, ['light-armour'], 35, 'Orcos y Goblins p.84'],
    ['orcs-and-goblins', 'og-squig-hunters', 6, [], 24, 'Orcos y Goblins p.85'],
    ['lizardmen', 'lz-skink-warriors', 10, ['javelins'], 55, 'Hombres Lagarto p.76'],
    ['lizardmen', 'lz-terradons', 2, ['poison-tips'], 82, 'Hombres Lagarto p.77'],
    ['chaos', 'ch-lord-of-change', 1, [], 525, 'Reino del Caos p.112'],
    ['chaos', 'ch-lord-of-change', 1, ['master-of-sorcery-4'], 725, 'Reino del Caos p.68'],
  ] as const)('%s %s x%i %j = %d (%s)', (armyId, unitId, size, optionIds, points, _page) => {
    expect(total(armyId, unitId, size, [...optionIds])).toBe(points)
  })

  // Dogs of War pp.31-59: "X and 4 troopers cost a total of N points", then N per extra model.
  it.each([
    ['dow-golgfag', 500, 44], ['dow-braganza', 151, 13], ['dow-long-drong', 263, 13],
    ['dow-voland', 215, 35], ['dow-pirazzo', 96, 10], ['dow-al-muktar', 212, 12],
    ['dow-leopold', 130, 10], ['dow-marksmen', 136, 11], ['dow-beorg', 231, 11],
    ['dow-vespero', 115, 9], ['dow-alcatani', 90, 9], ['dow-ricco', 141, 12],
    ['dow-birdmen', 170, 20],
  ])('%s: five models cost %d, each extra one %d', (unitId, minimum, extra) => {
    expect(total('dogs-of-war', unitId, 5)).toBe(minimum)
    expect(total('dogs-of-war', unitId, 8)).toBe(minimum + 3 * extra)
  })

  // Skaven p.68, Hombres Lagarto p.78: one half-price base per regiment, 100 for any other.
  it.each([
    ['skaven', 'sk-rat-swarms', 'sk-clanrats'],
    ['lizardmen', 'lz-lizard-swarms', 'lz-skink-warriors'],
    ['lizardmen', 'lz-serpent-swarms', 'lz-saurus-warriors'],
  ])('%s %s: half price once per regiment', (armyId, swarmId, regimentId) => {
    const army = getArmy(armyId)!
    const ratio = (swarms: string[]) =>
      validateRoster({
        id: 'r', name: 'r', armyId, pointsLimit: 0,
        entries: [...swarms, regimentId].map((unitId, i) => ({ id: `e${i}`, unitId, size: 10, optionIds: [], magicItemIds: [] })),
      }, army, 'en').filter((v) => v.rule === 'unit-ratio-max')
    expect(total(armyId, swarmId, 1)).toBe(50)
    expect(total(armyId, `${swarmId}-full`, 1)).toBe(100)
    expect(ratio([swarmId])).toEqual([])
    expect(ratio([swarmId, `${swarmId}-full`])).toEqual([])
    expect(ratio([swarmId, swarmId])).toHaveLength(1)
  })

  it('Heartseeker costs 50 (Warhammer Magia p.34)', () => {
    expect(getArmy('empire')!.magicItems.find((i) => i.id === 'mi-heartseeker')!.points).toBe(50)
  })

  it('Warp Lightning costs 2 power (Warhammer Magia p.69)', () => {
    expect(MAGIC_LORES.skaven.spells.find((s) => s.name === 'Warp Lightning')!.castingValue).toBe(2)
  })
})

describe('review 2026-12-21: corrected profiles', () => {
  it.each([
    ['vampire-counts', 'vc-vampire-count', line(6, 7, 5, 7, 6, 3, 8, 3, 9), 'Condes Vampiro p.62'],
    ['vampire-counts', 'vc-vampire-neonate', line(6, 6, 4, 6, 5, 2, 7, 2, 8), 'Condes Vampiro p.62'],
    ['vampire-counts', 'vc-vampire-bsb', line(6, 6, 4, 6, 5, 2, 7, 2, 8), 'Condes Vampiro p.63'],
    ['vampire-counts', 'vc-melkhior', line(6, 6, 4, 6, 6, 4, 7, 4, 10), 'Condes Vampiro p.74'],
    ['vampire-counts', 'vc-walach', line(6, 9, 6, 7, 6, 4, 9, 5, 10), 'Condes Vampiro p.79'],
    ['dwarfs', 'dw-longbeards', line(3, 5, 3, 4, 4, 1, 3, 1, 9), 'Enanos p.85'],
    ['dwarfs', 'dw-hammerers', line(3, 5, 3, 4, 4, 1, 3, 1, 9), 'Enanos p.85'],
    ['dwarfs', 'dw-ironbreakers', line(3, 5, 3, 4, 4, 1, 3, 1, 9), 'Enanos p.86'],
    ['skaven', 'sk-stormvermin', line(5, 4, 3, 4, 3, 1, 5, 1, 5), 'Skaven p.63'],
    ['skaven', 'sk-sewer-runners', line(6, 4, 4, 4, 3, 1, 5, 1, 7), 'Skaven p.64'],
    ['skaven', 'sk-assassins', line(6, 5, 4, 4, 3, 1, 5, 2, 7), 'Skaven p.64'],
    ['skaven', 'sk-plague-monks', line(5, 3, 3, 3, 4, 1, 4, 1, 5), 'Skaven p.65'],
    ['skaven', 'sk-plague-censer-bearers', line(5, 4, 0, 4, 4, 1, 4, 1, 5), 'Skaven p.65'],
    ['skaven', 'sk-verminlord', line(8, 8, 8, 8, 7, 7, 10, 8, 10), 'Skaven p.62'],
    ['skaven', 'sk-skrolk', line(5, 6, 4, 4, 5, 3, 7, 4, 7), 'Skaven p.70'],
    ['skaven', 'sk-ikit-claw', line(5, 5, 3, 5, 4, 4, 8, 3, 9), 'Skaven p.71'],
    ['skaven', 'sk-snitch', line(6, 8, 6, 4, 4, 3, 10, 5, 9), 'Skaven p.73'],
    ['skaven', 'sk-manticore', line(6, 6, 0, 7, 7, 5, 4, 4, 8), 'Skaven p.68'],
    ['skaven', 'sk-winged-serpent', line(6, 5, 0, 5, 6, 4, 4, 3, 5), 'Skaven p.68'],
    ['chaos-dwarfs', 'cd-manticore', line(6, 6, 0, 7, 7, 5, 4, 4, 8), 'Enanos del Caos p.62'],
    ['chaos-dwarfs', 'cd-chimera', line(6, 4, 0, 7, 6, 6, 4, 6, 8), 'Enanos del Caos p.62'],
    ['chaos-dwarfs', 'cd-winged-serpent', line(6, 5, 0, 5, 6, 4, 4, 3, 5), 'Enanos del Caos p.62'],
    ['wood-elves', 'we-pegasus', line(8, 3, 0, 4, 4, 3, 4, 2, 5), 'Elfos Silvanos p.69'],
    ['wood-elves', 'we-unicorn', line(9, 5, 0, 4, 4, 3, 4, 2, 9), 'Elfos Silvanos p.69'],
    ['dark-elves', 'de-executioners', line(5, 5, 4, 4, 3, 1, 6, 1, 8), 'Elfos Oscuros p.51'],
    ['bretonnia', 'br-commoner-champion', line(4, 4, 4, 4, 3, 1, 4, 2, 7), 'Bretonia p.61'],
    ['dogs-of-war', 'dow-golgfag', line(6, 3, 2, 4, 5, 3, 3, 2, 7), 'Mercenarios p.31'],
    ['lizardmen', 'lz-inxi-huinzi', line(6, 4, 5, 4, 3, 2, 6, 3, 7), 'Hombres Lagarto p.84'],
  ] as const)('%s %s', (armyId, unitId, expected, _page) => {
    expect(effectiveStatLine(unitOf(armyId, unitId), [])).toEqual(expected)
  })

  it('the Screaming Bell shows its carriage, with the Bellringer beneath (Skaven p.67)', () => {
    const bell = unitOf('skaven', 'sk-screaming-bell')
    expect(bell.statLine).toEqual({ S: 7, T: 7, W: 6, I: 1 })
    expect(bell.profiles!.map((p) => p.statLine)).toEqual([line(5, 3, 3, 4, 3, 1, 4, 1, 4)])
  })

  // Every book that lists them prints the same three Dragon rows.
  it('Great and Emperor Dragons are the same creature in every army', () => {
    const rows = (suffix: string) => ARMIES.flatMap((a) => a.units.flatMap((u) => [
      ...(u.id.endsWith(`-${suffix}`) && !u.isCharacter ? [u.statLine] : []),
      ...(u.mounts ?? []).filter((m) => m.id === `mount-${suffix}`).map((m) => m.statLine),
    ]))
    for (const [suffix, expected] of [
      ['great-dragon', line(6, 7, 0, 7, 7, 8, 7, 8, 8)],
      ['emperor-dragon', line(6, 8, 0, 8, 8, 9, 6, 9, 9)],
    ] as const) {
      expect(rows(suffix).length).toBeGreaterThan(10)
      for (const row of rows(suffix)) expect(row).toEqual(expected)
    }
  })

  it('mounts share the corrected rows', () => {
    for (const [armyId, id, expected] of [
      ['wood-elves', 'mount-pegasus', line(8, 3, 0, 4, 4, 3, 4, 2, 5)],
      ['wood-elves', 'mount-unicorn', line(9, 5, 0, 4, 4, 3, 4, 2, 9)],
      ['dark-elves', 'mount-dark-steed', line(9, 3, 0, 3, 3, 1, 4, 1, 5)],
      ['chaos-dwarfs', 'mount-giant-wolf', line(9, 4, 0, 3, 3, 1, 3, 1, 3)],
      ['skaven', 'mount-manticore', line(6, 6, 0, 7, 7, 5, 4, 4, 8)],
    ] as const) {
      const found = mountsWithId(armyId, id)
      expect(found.length).toBeGreaterThan(0)
      for (const m of found) expect(m.statLine).toEqual(expected)
    }
  })
})

// Read on the scans on 2026-12-21; see CITATIONS.md, "Rule gaps closed after the full review".
describe('rule gaps closed after the full review', () => {
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({ id: `${unitId}-${extra.size ?? 1}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra })
  const found = (armyId: string, entries: RosterEntry[]) =>
    validateRoster({ id: 'r', name: 't', armyId, pointsLimit: 2000, entries }, getArmy(armyId)!, 'en').map((v) => v.rule)

  it('Magnus carries no magic items (Imperio p.68)', () => {
    expect(found('empire', [entry('emp-magnus', { isGeneral: true, magicItemIds: ['mi-dispel-scroll'] })])).toContain('magic-items-count')
  })

  it('every army can buy the Power Wand for 25 points (Magia p.75)', () => {
    for (const army of ARMIES) expect(army.magicItems.find((i) => i.id === 'mi-power-wand')?.points).toBe(25)
  })

  it('Kragg is the army\'s one Runesmith (Enanos p.81)', () => {
    expect(found('dwarfs', [entry('dw-kragg-the-grim')])).not.toContain('unit-group-max')
    expect(found('dwarfs', [entry('dw-kragg-the-grim'), entry('dw-runesmith')])).toContain('unit-group-max')
  })

  it('the Anvil of Doom needs a Runesmith (Enanos p.84)', () => {
    expect(found('dwarfs', [entry('dw-anvil-of-doom')])).toContain('unit-requires')
    expect(found('dwarfs', [entry('dw-anvil-of-doom'), entry('dw-kragg-the-grim')])).not.toContain('unit-requires')
  })

  it.each(['lz-stegadon', 'lz-salamander'])('%s is a regiment, one per unit of Saurus or Skinks (Lizardmen pp.77-78)', (id) => {
    expect(unitOf('lizardmen', id).role).toBe('regiment')
    expect((unitOf('lizardmen', id).options ?? []).map((o) => o.id)).not.toContain('musician')
    const skinks = entry('lz-skink-warriors', { size: 10 })
    expect(found('lizardmen', [skinks, entry(id)])).not.toContain('unit-ratio-max')
    expect(found('lizardmen', [skinks, entry(id, { size: 2 })])).toContain('unit-ratio-max')
  })

  // p.78 (owner ruling, 2026-12-22): Saurus Warriors and Skink Warriors, no other Saurus or Skinks.
  it.each([['lz-temple-guard', 5], ['lz-cold-one-riders', 5]])('%s do not bring a Salamander', (id, size) => {
    // Mazdamundi, so that the Temple Guard themselves are allowed.
    const base = [entry('lz-lord-mazdamundi'), entry(id, { size })]
    expect(found('lizardmen', [...base, entry('lz-salamander')])).toContain('unit-ratio-max')
    expect(found('lizardmen', [...base, entry('lz-stegadon')])).not.toContain('unit-ratio-max')
  })

  it('the War Hawk has one profile, ridden by a character or by the riders (Elfos Silvanos pp.63-81)', () => {
    const hawk = line(2, 4, 0, 3, 3, 1, 5, 1, 7)
    expect(unitOf('wood-elves', 'we-general').mounts!.find((m) => m.id === 'mount-war-hawk')!.statLine).toEqual(hawk)
    expect(unitOf('wood-elves', 'we-warhawk-riders').mount!.statLine).toEqual(hawk)
  })

  // Orcos y Goblins pp.79-81 and pp.90-92: "tu ejército deberá incluir al menos una Peña de la misma raza".
  it.each([
    ['og-warboss-black-orc', 'og-black-orcs', 'og-orc-boyz'],
    ['og-bsb-forest-goblin', 'og-forest-goblins', 'og-goblins'],
    ['og-bigboss-savage-orc', 'og-savage-boar-boyz', 'og-orc-boyz'],
    ['og-shaman-night-goblin', 'og-night-goblins', 'og-goblins'],
    ['og-gorfang', 'og-orc-boyz', 'og-black-orcs'],
    ['og-morglum', 'og-black-orcs', 'og-orc-boyz'],
    ['og-grom', 'og-goblins', 'og-night-goblins'],
  ])('%s needs a mob of his race: %s, not %s', (character, own, other) => {
    expect(found('orcs-and-goblins', [entry(character), entry(own, { size: 10 })])).not.toContain('unit-requires')
    expect(found('orcs-and-goblins', [entry(character), entry(other, { size: 10 })])).toContain('unit-requires')
  })

  it('a Stegadon carries its standard on the howdah, with no bearer', () => {
    const steg = entry('lz-stegadon', { magicStandardId: eligibleMagicStandards(unitOf('lizardmen', 'lz-stegadon'), getArmy('lizardmen')!)[0].id })
    expect(found('lizardmen', [steg]).filter((r) => r.startsWith('magic-standard'))).toEqual([])
  })

  it('Mazdamundi brings a unit of Temple Guard like any Slann (Lizardmen pp.75, 87)', () => {
    expect(found('lizardmen', [entry('lz-lord-mazdamundi', { isGeneral: true }), entry('lz-temple-guard', { size: 5 })])).not.toContain('unit-ratio-max')
  })

  // Enanos del Caos p.57, "PALADINES"; Movement 8, 20 and 10 cm.
  it.each([
    ['cd-champion', 48, line(3, 5, 4, 4, 4, 1, 3, 2, 9)],
    ['cd-bull-centaur-champion', 106, line(8, 5, 4, 5, 4, 2, 4, 3, 9)],
    ['cd-hobgoblin-champion', 27, line(4, 4, 4, 4, 3, 1, 3, 2, 6)],
    ['cd-orc-champion', 33, line(4, 4, 4, 4, 4, 1, 3, 2, 7)],
    ['cd-black-orc-champion', 42, line(4, 5, 4, 5, 4, 1, 3, 2, 8)],
    ['cd-goblin-champion', 15, line(4, 3, 4, 4, 3, 1, 3, 2, 5)],
  ] as Array<[string, number, StatLine]>)('%s as printed', (id, points, stats) => {
    expect(unitOf('chaos-dwarfs', id)).toMatchObject({ pointsPerModel: points, statLine: stats, characterRank: 'champion', canBeGeneral: false })
  })

  // p.57: "Cualquier unidad puede incluir a un Paladín (o Jefe Goblinoide)"; p.12: Black Orc
  // characters may lead Orcs and Goblins, never Hobgoblins.
  it.each([
    ['cd-champion', ['cd-warriors', 'cd-blunderbusses']],
    ['cd-bull-centaur-champion', ['cd-bull-centaurs']],
    ['cd-hobgoblin-champion', ['cd-hobgoblins', 'cd-sneaky-gitz', 'cd-hobgoblin-archers', 'cd-wolf-riders']],
    ['cd-orc-champion', ['cd-orcs']],
    ['cd-black-orc-champion', ['cd-black-orcs', 'cd-orcs', 'cd-goblins']],
    ['cd-goblin-champion', ['cd-goblins']],
  ])('%s needs a regiment of his to lead, one each', (id, regiments) => {
    const all = getArmy('chaos-dwarfs')!.units.filter((u) => u.role === 'regiment').map((u) => u.id)
    for (const r of all) {
      const one = found('chaos-dwarfs', [entry(id), entry(r, { size: 10 })])
      expect(one.includes('champion-no-regiment'), `${id} with ${r}`).toBe(!regiments.includes(r))
      if (!regiments.includes(r)) continue
      expect(one).not.toContain('champion-shares-regiment')
      expect(found('chaos-dwarfs', [entry(id), entry(id), entry(r, { size: 10 })])).toContain('champion-shares-regiment')
    }
  })

  it('a Hobgoblin Hero rides a Giant Wolf and needs a Hobgoblin regiment (Enanos del Caos p.57)', () => {
    expect(found('chaos-dwarfs', [entry('cd-hobgoblin-hero')])).toEqual(expect.arrayContaining(['mount-required', 'unit-requires']))
    const legal = found('chaos-dwarfs', [entry('cd-hobgoblin-hero', { mountId: 'mount-giant-wolf' }), entry('cd-hobgoblins', { size: 10 })])
    expect(legal).not.toContain('mount-required')
    expect(legal).not.toContain('unit-requires')
  })
})
