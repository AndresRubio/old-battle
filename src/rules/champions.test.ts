import { describe, expect, it } from 'vitest'
import { ARMIES, getArmy } from '../data/armies'
import { STANDARD_5E_COMPOSITION, type Army, type Roster, type UnitProfile } from '../data/types'
import { championFindings } from './champions'
import { validateRoster } from './validate'

const roster = (armyId: string, unitIds: string[]): Roster => ({
  id: 'r', name: 'r', armyId, pointsLimit: 0,
  entries: unitIds.map((unitId, i) => ({ id: `e${i}`, unitId, size: 10, optionIds: [], magicItemIds: [] })),
})
const rules = (armyId: string, unitIds: string[]) => championFindings(roster(armyId, unitIds), getArmy(armyId)!).map((f) => f.rule)
const message = (armyId: string, unitIds: string[], lang: 'en' | 'es') =>
  validateRoster(roster(armyId, unitIds), getArmy(armyId)!, lang).find((v) => v.rule.startsWith('champion-'))?.message

describe('one regiment per champion', () => {
  it('two different champions cannot share the only regiment', () => {
    expect(rules('chaos-dwarfs', ['cd-orc-champion', 'cd-black-orc-champion', 'cd-orcs'])).toEqual(['champion-shares-regiment'])
    expect(rules('chaos-dwarfs', ['cd-orc-champion', 'cd-black-orc-champion', 'cd-orcs', 'cd-goblins'])).toEqual([])
  })

  it('moves a champion to another regiment when that makes room', () => {
    // The Black Orc Boss comes first and could take the Orcs, the only choice of the Orc Boss.
    expect(rules('chaos-dwarfs', ['cd-orcs', 'cd-black-orcs', 'cd-black-orc-champion', 'cd-orc-champion'])).toEqual([])
  })

  it('names only those who compete, and says how many regiments there are', () => {
    const list = ['cd-orc-champion', 'cd-black-orc-champion', 'cd-orcs', 'cd-bull-centaur-champion', 'cd-bull-centaurs']
    expect(message('chaos-dwarfs', list, 'en')).toBe('Orc Boss, Black Orc Boss: 2 for 1 regiment (Orcs). Each regiment can have only one.')
    expect(message('chaos-dwarfs', list, 'es')).toBe('Jefe Orco, Jefe Orco Negro: hay 2 para 1 regimiento (Orcos). Cada regimiento lleva como máximo uno.')
  })

  it('tells separate shortages separately, and one shortage once', () => {
    expect(rules('chaos-dwarfs', ['cd-orc-champion', 'cd-orc-champion', 'cd-orc-champion', 'cd-orcs'])).toHaveLength(1)
    expect(rules('chaos-dwarfs', ['cd-orc-champion', 'cd-orc-champion', 'cd-orcs', 'cd-champion', 'cd-champion', 'cd-warriors'])).toHaveLength(2)
  })

  it('a champion with no regiment of his says which he could lead, unless that is most of the list', () => {
    expect(message('undead', ['ud-wraith-paladin', 'ud-mummies'], 'en')).toMatch(/^Wraith: must go with a regiment.*Possible regiments: .*Zombies/)
    expect(message('empire', ['emp-paladin'], 'es')).toBe('Paladín: debe ir con un regimiento y no hay ninguno que pueda dirigir.')
  })

  it('any number of Slayer Paladins may join one unit of Slayers, but they need one (Enanos p.84)', () => {
    const slayers = ['dw-giant-slayer', 'dw-giant-slayer', 'dw-dragon-slayer', 'dw-demon-slayer']
    expect(rules('dwarfs', [...slayers, 'dw-slayers'])).toEqual([])
    expect(rules('dwarfs', ['dw-giant-slayer', 'dw-warriors'])).toEqual(['champion-no-regiment'])
  })

  // p.79: "es perfectamente posible que una unidad esté compuesta mayoritaria o totalmente por Paladines", minimum five.
  it('five Slayer Paladins make a unit of Slayers by themselves', () => {
    const five = ['dw-giant-slayer', 'dw-giant-slayer', 'dw-giant-slayer', 'dw-dragon-slayer', 'dw-demon-slayer']
    expect(rules('dwarfs', five)).toEqual([])
    expect(rules('dwarfs', five.slice(1))).toEqual(Array(3).fill('champion-no-regiment'))
  })

  it('that unit counts as a Slayer regiment, which other Dwarf regiments must match (p.87)', () => {
    const five = Array<string>(5).fill('dw-giant-slayer')
    const capped = (unitIds: string[]) => validateRoster(roster('dwarfs', unitIds), getArmy('dwarfs')!).filter((v) => v.rule === 'unit-ratio-max')
    expect(capped(five)).toHaveLength(1)
    expect(capped([...five, 'dw-warriors'])).toEqual([])
    // With Slayers in the army they join them, and there is still one regiment.
    expect(capped([...five, 'dw-slayers', 'dw-warriors'])).toEqual([])
    expect(capped(five.slice(1))).toEqual([])
  })

  // The pairing against brute force: a shortage is reported exactly when no assignment seats everyone.
  it('agrees with trying every assignment, on random armies', () => {
    let seed = 7
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    const canSeatAll = (choices: number[][], taken: number[] = []): boolean =>
      choices.length === 0 || choices[0].some((r) => !taken.includes(r) && canSeatAll(choices.slice(1), [...taken, r]))
    let short = 0
    for (let round = 0; round < 500; round++) {
      const kinds = ['r0', 'r1', 'r2', 'r3']
      const unit = (over: Partial<UnitProfile>): UnitProfile => ({ id: 'x', name: 'x', role: 'regiment', pointsPerModel: 1, ...over })
      const champions = Array.from({ length: 4 }, (_, i) =>
        unit({ id: `c${i}`, role: 'character', isCharacter: true, leads: kinds.filter((_k, k) => k === i || random(3) === 0) }))
      const army: Army = { id: 'rnd', name: 'rnd', composition: STANDARD_5E_COMPOSITION, magicItems: [], units: [...kinds.map((id) => unit({ id })), ...champions] }
      const regiments = Array.from({ length: 1 + random(4) }, () => kinds[random(4)])
      const present = Array.from({ length: 1 + random(5) }, () => champions[random(4)])
      const choices = present.map((c) => regiments.flatMap((r, i) => (c.leads!.includes(r) ? [i] : []))).filter((c) => c.length > 0)
      const found = championFindings(roster('rnd', [...regiments, ...present.map((c) => c.id)]), army).filter((f) => f.rule === 'champion-shares-regiment')
      expect(found.length > 0, JSON.stringify({ regiments, present: present.map((c) => [c.id, c.leads]) })).toBe(!canSeatAll(choices))
      for (const f of found) if (f.rule === 'champion-shares-regiment') expect(f.params.championCount).toBeGreaterThan(f.params.regimentCount)
      if (found.length) short++
    }
    expect(short).toBeGreaterThan(50)
    expect(short).toBeLessThan(450)
  })
})

describe('who leads what, by the books', () => {
  // The gap this closes: 24 champions said "Leads a ... regiment" and nothing checked it.
  // The Chaos Champion is a Warlord with a warband of "una o más unidades" (Reino del Caos p.100), no regiment's officer.
  const FREE = ['ch-champion']
  it.each(ARMIES.map((a) => [a.id, a] as const))('%s: every character described as leading a regiment names his regiments', (_id, army) => {
    const says = /\bleads? (a|an|the|any) |may be led by a Champion|may include a single|Regiment Champion/i
    const silent = army.units.filter((u) => u.characterRank === 'champion' && !u.isBSB && !u.leads && !FREE.includes(u.id) && says.test([u.name, ...(u.specialRules ?? [])].join('\n')))
    expect(silent.map((u) => u.id)).toEqual([])
  })

  // The whole list of every champion, so that a regiment lost or added by accident shows up.
  it('the recorded lists', async () => {
    const lists = ARMIES.flatMap((a) => a.units.flatMap((u) => (u.leads ? [`${a.id}\t${u.id}${u.sharesRegiment ? ' (shares)' : ''}\t${u.leads.join(', ')}`] : [])))
    await expect(lists.join('\n') + '\n').toMatchFileSnapshot('./__snapshots__/champion-leads.txt')
  })

  it.each([
    ['bretonnia', 'br-commoner-champion', 'br-knights-errant'],
    ['bretonnia', 'br-knightly-champion', 'br-grail-knights'],
    ['dark-elves', 'de-master', 'de-witch-elves'],
    ['dark-elves', 'de-master', 'de-harpies'],
    ['dwarfs', 'dw-paladin', 'dw-slayers'],
    ['empire', 'emp-paladin', 'emp-flagellants'],
    ['empire', 'emp-paladin', 'emp-engineer-scouts'],
    ['lizardmen', 'lz-skink-champion', 'lz-saurus-warriors'],
    ['lizardmen', 'lz-saurus-champion', 'lz-kroxigor'],
    ['norse', 'no-champion', 'no-valkyries'],
    ['orcs-and-goblins', 'og-boss-orc', 'og-black-orcs'],
    ['orcs-and-goblins', 'og-boss-night-goblin', 'og-squig-hoppers'],
    ['skaven', 'sk-paladin', 'sk-globadiers'],
    ['undead', 'ud-wraith-paladin', 'ud-mummies'],
    ['vampire-counts', 'vc-skeleton-paladin', 'vc-zombies'],
    ['wood-elves', 'we-paladin', 'we-wardancers'],
  ])('%s: %s cannot lead %s', (army, champion, regiment) => {
    expect(rules(army, [champion, regiment])).toEqual(['champion-no-regiment'])
  })

  it.each([
    ['bretonnia', 'br-knightly-champion', 'br-knights-errant'],
    ['dark-elves', 'de-hag', 'de-witch-elves'],
    ['dwarfs', 'dw-paladin', 'dw-thunderers'],
    ['empire', 'emp-paladin', 'emp-halberdiers'],
    ['halflings', 'hf-housewife-matron', 'hf-housewives'],
    ['high-elves', 'he-paladin', 'he-tiranoc-chariot'],
    ['lizardmen', 'lz-skink-champion', 'lz-terradons'],
    ['norse', 'no-champion', 'no-thralls'],
    ['orcs-and-goblins', 'og-boss-night-goblin', 'og-squig-hunters'],
    ['skaven', 'sk-paladin', 'sk-slaves'],
    ['undead', 'ud-wraith-paladin', 'ud-skeletal-cavalry'],
    ['vampire-counts', 'vc-wight-lord', 'vc-grave-guard'],
    ['wood-elves', 'we-paladin', 'we-warhawk-riders'],
  ])('%s: %s may lead %s, one each', (army, champion, regiment) => {
    expect(rules(army, [champion, regiment])).toEqual([])
    expect(rules(army, [champion, champion, regiment])).toEqual(['champion-shares-regiment'])
  })
})
