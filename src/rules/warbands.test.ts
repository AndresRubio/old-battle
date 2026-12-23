import { describe, expect, it } from 'vitest'
import { getArmy } from '../data/armies'
import type { Roster, RosterEntry } from '../data/types'
import { entryPoints } from './points'
import { validateRoster } from './validate'
import { warbandFindings } from './warbands'

const chaos = getArmy('chaos')!
let next = 0
const e = (unitId: string, size = 1, over: Partial<RosterEntry> = {}): RosterEntry => ({
  id: `e${next++}`, unitId, size, optionIds: [], magicItemIds: [], ...over,
})
const roster = (entries: RosterEntry[]): Roster => ({ id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries })
const found = (...entries: RosterEntry[]) => warbandFindings(roster(entries), chaos).map((f) => f.rule)
/** Marauders worth about this much: each entry is one unit. */
const cost = (x: RosterEntry) => entryPoints(x, chaos, [x])

describe('Chaos warbands (Reino del Caos pp.96-117)', () => {
  it('a warlord needs a host worth at least what he costs, gear included', () => {
    const warriors = (n: number) => e('ch-warriors', n)
    const each = cost(warriors(1))
    const lord = e('ch-lord')
    const enough = Math.ceil(255 / each)
    expect(found(lord, warriors(enough))).toEqual([])
    expect(found(lord, warriors(enough - 1))).toEqual(['warband-too-small'])
    const rider = e('ch-lord', 1, { mountId: 'mount-chaos-steed', optionIds: ['mark-khorne'] })
    expect(cost(rider)).toBe(255 + 4 + 45)
    expect(found(rider, warriors(enough))).toEqual(['warband-too-small'])
  })

  it('each needs a host of his own: no unit is in two', () => {
    const heroes = () => [e('ch-champion'), e('ch-champion')] // 61 each
    const big = e('ch-warriors', 20)
    expect(cost(big)).toBeGreaterThan(122)
    expect(found(...heroes(), big)).toEqual(['warbands-shared'])
    expect(found(...heroes(), e('ch-warriors', 10), e('ch-warriors', 10))).toEqual([])
  })

  it('only their own kind counts, and the Grey Infernal for nobody', () => {
    expect(found(e('ch-beastlord'), e('ch-warriors', 40))).toEqual(['warband-too-small'])
    expect(found(e('ch-beastlord'), e('ch-gors', 20))).toEqual([])
    expect(found(e('ch-lord'), e('ch-dragon-ogres', 10))).toEqual(['warband-too-small'])
  })

  it('named characters go by the points their page prints', () => {
    const valnir = e('ch-valnir', 1)
    const each = cost(e('ch-warriors', 1))
    expect(found(valnir, e('ch-warriors', Math.ceil(340 / each)))).toEqual([])
    expect(found(valnir, e('ch-warriors', Math.ceil(340 / each) - 1))).toEqual(['warband-too-small'])
    expect(found(e('ch-mordrek'))).toEqual([]) // "sin hueste"
  })

  it('Archaon may add one unit of Beastmen or Daemons, never two, and never those alone', () => {
    const gors = () => e('ch-gors', 30) // 300 each
    const warriors = e('ch-warriors', Math.ceil(330 / cost(e('ch-warriors', 1))))
    expect(found(e('ch-archaon'), warriors, gors())).toEqual([])
    expect(found(e('ch-archaon'), gors(), gors(), gors())).toEqual(['warband-too-small'])
    const few = e('ch-warriors', 5)
    expect(found(e('ch-archaon'), few, gors(), gors(), gors())).toEqual(['warband-too-small'])
  })

  it("daemons follow their own god; a Prince with no Mark takes any (p.112)", () => {
    const letters = e('ch-bloodletters', 20)
    const prince = (optionIds: string[] = []) => e('ch-daemon-prince', 1, { optionIds })
    expect(found(prince(), letters)).toEqual([])
    expect(found(prince(['mark-khorne']), letters)).toEqual([])
    expect(found(prince(['mark-nurgle']), letters)).toEqual(['warband-too-small'])
  })

  it('Spawn may join a daemon lord, and nobody else (pp.113, 120)', () => {
    // The app adds Spawn one at a time.
    const spawn = Array.from({ length: 5 }, () => e('ch-chaos-spawn'))
    expect(found(e('ch-daemon-prince'), ...spawn)).toEqual([])
    expect(found(e('ch-daemon-prince', 1, { optionIds: ['mark-khorne'] }), ...spawn)).toEqual([])
    expect(found(e('ch-lord'), ...spawn)).toEqual(['warband-too-small'])
  })

  it('units no warlord in the list can take change nothing', () => {
    const list = [e('ch-hero'), e('ch-hero'), e('ch-warriors', 8)]
    const short = warbandFindings(roster(list), chaos)
    expect(short.map((f) => f.rule)).toEqual(['warbands-shared'])
    const crowd = Array.from({ length: 13 }, () => e('ch-bloodletters', 10))
    expect(warbandFindings(roster([...list, ...crowd]), chaos)).toEqual(short)
  })

  it('a Greater Daemon needs no host while a mortal is the General: he is summoned (p.97)', () => {
    const lord = e('ch-lord', 1, { isGeneral: true })
    const host = e('ch-warriors', 30)
    expect(found(lord, host, e('ch-bloodthirster'))).toEqual([])
    expect(found(e('ch-bloodthirster', 1, { isGeneral: true }))).toEqual(['warband-too-small'])
  })

  it('agrees with trying every assignment, on random armies', () => {
    let seed = 11
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    let bad = 0
    for (let round = 0; round < 250; round++) {
      const lords = Array.from({ length: 1 + random(3) }, () => e(['ch-champion', 'ch-hero', 'ch-beast-shaman', 'ch-beast-chieftain'][random(4)]))
      const archaon = random(4) === 0 ? e('ch-archaon') : undefined
      const units = Array.from({ length: 1 + random(5) }, () =>
        e(['ch-warriors', 'ch-marauders', 'ch-gors', 'ch-ungors'][random(4)], (archaon ? 15 : 5) + random(archaon ? 40 : 12)))
      const beast = (id: string) => /beast|gors/.test(id)
      // Archaon's host is tracked apart: his points still to find, his warrior units and his others.
      const fits = (left: number[], i: number, his = { left: archaon ? 630 : 0, own: archaon ? 0 : 1, extra: 0 }): boolean => {
        if (i === units.length) return left.every((n) => n <= 0) && his.left <= 0 && his.own > 0 && his.extra <= 1
        const kind = beast(units[i].unitId)
        const worth = cost(units[i])
        return (
          fits(left, i + 1, his) ||
          lords.some((l, k) => beast(l.unitId) === kind && fits(left.map((n, j) => (j === k ? n - worth : n)), i + 1, his)) ||
          (archaon !== undefined && fits(left, i + 1, { left: his.left - worth, own: his.own + (kind ? 0 : 1), extra: his.extra + (kind ? 1 : 0) }))
        )
      }
      const ok = fits(lords.map(cost), 0)
      const list = [...lords, ...(archaon ? [archaon] : []), ...units]
      expect(found(...list).length === 0, JSON.stringify(list.map((x) => [x.unitId, x.size]))).toBe(ok)
      if (!ok) bad++
    }
    expect(bad).toBeGreaterThan(40)
    expect(bad).toBeLessThan(230)
  })

  it('answers quickly on the largest list it splits', () => {
    const list = [
      e('ch-archaon'),
      ...Array.from({ length: 5 }, () => e('ch-champion')),
      ...Array.from({ length: 12 }, (_, i) => e('ch-warriors', 7 + (i % 3))),
    ]
    const start = performance.now()
    found(...list)
    expect(performance.now() - start).toBeLessThan(150)
  })

  it('says it in both languages', () => {
    const say = (lang: 'en' | 'es') => validateRoster(roster([e('ch-lord'), e('ch-gors', 10)]), chaos, lang).find((v) => v.rule === 'warband-too-small')!.message
    expect(say('en')).toBe('Chaos Lord: needs a host of at least 255 pts. The units in the list this character may bring add up to 0 pts.')
    expect(say('es')).toMatch(/necesita una hueste propia de al menos 255 ptos\. .* suman 0 ptos\.$/)
  })
})
