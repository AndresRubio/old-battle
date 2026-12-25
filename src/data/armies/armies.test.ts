import { describe, it, expect } from 'vitest'
import { ARMIES, getArmy } from './index'
import { validateRoster } from '../../rules/validate'
import { entryPoints, pointsByRole, effectiveStatLine, carriedMagicItems, unitOptionCost } from '../../rules/points'
import { findRule } from '../rules'
import { summarize } from '../../rules/summary'
import { MAGIC_ITEM_ALLOWANCE, magicItemAllowance, usedMagicItemSlots } from '../../rules/magicItems'
import type { Roster, RosterEntry, StatLine, UnitProfile } from '../types'
import { COMMON_MAGIC_ITEMS, ARMY_MAGIC_ITEMS } from '../magicItems'
import { isWizardLevelId } from '../unitOptions'
import { MAGIC_LORES } from '../lores'
import { RULE_PHRASE_ES } from '../../i18n/rulePhrases'
import { toggleMagicItem } from '../../state/rosterOps'

// The mechanical data-format invariants (unique ids, mount-option namespace,
// selection-rule references, restrictedTo leaks…) are enforced at CONSTRUCTION
// time by assertArmyIntegrity in the armies/index.ts assembly pipeline — a
// malformed army throws at module load, so importing ARMIES above is itself
// the check. See integrity.ts / integrity.test.ts. Only the domain-semantic
// expectations remain here.
describe('army data integrity', () => {
  for (const army of ARMIES) {
    describe(army.name, () => {
      it('has at least one possible General', () => {
        expect(army.units.some((u) => u.canBeGeneral)).toBe(true)
      })

      it('has core regiments and characters', () => {
        expect(army.units.some((u) => u.role === 'regiment')).toBe(true)
        expect(army.units.some((u) => u.role === 'character')).toBe(true)
      })

      it('marks dedicated battle-standard units with isBSB', () => {
        // FAQ v2.20 §23.2: dedicated battle-standard units carry a magic banner
        // without the per-entry toggle, so they must be flagged isBSB === true.
        for (const u of army.units) {
          if (/battle-standard|-bsb/.test(u.id)) {
            expect(u.isBSB, `${u.id} should have isBSB === true`).toBe(true)
          }
        }
      })
    })
  }
})

describe('unit magic standards', () => {
  const mentionsStandard = (u: { specialRules?: string[] }) =>
    u.specialRules?.some((r) => /magic standard/i.test(r)) ?? false

  for (const army of ARMIES) {
    it(`${army.id}: every regiment whose army list allows a magic standard is flagged`, () => {
      for (const u of army.units) {
        if (u.role === 'regiment' && !u.noCommand && mentionsStandard(u)) {
          expect(u.magicStandard, `${u.id} should be allowed a magic standard`).toBeDefined()
        }
      }
    })

    // Characters never carry a unit magic standard: a BSB spends a normal magic-item
    // slot on it instead (that path is magicItemIds). Every other role can be a
    // legitimate carrier — regiments via a standard bearer, and chariots, the
    // Stegadon howdah and Halfling farm machines on the model itself.
    it(`${army.id}: a magic standard is never flagged on a character`, () => {
      for (const u of army.units) {
        if (u.magicStandard) {
          expect(u.role, `${u.id} has magicStandard but is a character`).not.toBe('character')
        }
      }
    })
  }
})

describe('command groups', () => {
  // A standard bearer and a musician are extra miniatures in the rank and file,
  // each costing double an equipped one. An entry that never forms a rank and
  // file of its own therefore has none to buy: models that hide inside another
  // regiment (Fanatics, Berserkers, Assassins), models that merely accompany
  // one (Plague Censer Bearers), and a pack led by a single keeper rather than
  // by its own command models (the Norse and Clan Moulder Beastmasters).
  const NO_RANK_AND_FILE = [
    'ch-nurglings', 'ch-swarms',
    'hf-crazed-cooks',
    'no-berserkers', 'no-ulfjarls',
    'no-beastmaster-snow-trolls', 'no-beastmaster-giant-wolves', 'no-beastmaster-bears',
    'og-night-goblin-fanatics', 'og-squig-hoppers',
    'sk-assassins', 'sk-beastmasters', 'sk-plague-censer-bearers',
    'vc-spectral-host', 'vc-spectral-maidens',
  ]

  for (const id of NO_RANK_AND_FILE) {
    it(`${id}: forms no rank and file, so has no command group to buy`, () => {
      const unit = ARMIES.flatMap((a) => a.units).find((u) => u.id === id)
      expect(unit, `${id} not found`).toBeDefined()
      expect(unit!.noCommand, `${id} should be noCommand`).toBe(true)
      expect((unit!.options ?? []).map((o) => o.id)).not.toContain('standard')
    })
  }

  // Skirmishing does not take a unit's standard away: in skirmish formation a
  // unit still counts "Unit standard gets combat resolution bonus" (FAQ 1996
  // §3.6.1, citing Rule Book pp.90-91). So skirmishing alone is never a reason
  // to withhold the command group — only an entry's own army-list text is, and
  // the entries that have such text state it in their special rules.
  it('skirmishing alone never costs a regiment its command group', () => {
    const skirmishers = ARMIES.flatMap((a) => a.units).filter(
      (u) => u.role === 'regiment' && u.specialRules?.some((r) => /skirmish/i.test(r)),
    )
    const denied = /no (command|standard|champion)|may not take command|Regiment of Renown/i
    for (const u of skirmishers) {
      if (u.noCommand) {
        expect(
          u.specialRules?.some((r) => denied.test(r)),
          `${u.id} is noCommand but nothing in its rules denies it a command group`,
        ).toBe(true)
      }
    }
  })

  // The Regiments of Renown are sold at a fixed price that already includes
  // their named standard bearer and musician, so offering the upgrade again
  // would charge for them twice.
  it('Regiments of Renown price their command models in, and never offer them again', () => {
    const ror = ARMIES.flatMap((a) => a.units).filter(
      (u) => u.role === 'regiment' && u.specialRules?.some((r) => /Regiment of Renown/i.test(r)),
    )
    expect(ror.length).toBeGreaterThan(10)
    for (const u of ror) {
      expect(u.noCommand, `${u.id} is a Regiment of Renown and must be noCommand`).toBe(true)
    }
  })
})

describe('magic-item catalog completeness', () => {
  it('includes the Dispel Scroll and Warrior Familiar', () => {
    const ids = new Set(COMMON_MAGIC_ITEMS.map((i) => i.id))
    expect(ids.has('mi-dispel-scroll')).toBe(true)
    expect(ids.has('mi-warrior-familiar')).toBe(true)
  })
  it('marks exactly the documented exceptions as duplicable', () => {
    // Warhammer Magia pp.30-31 names only the Dispel Scrolls and the Familiars. The FAQ
    // v2.20 §19.3 also frees Power Scrolls and potions; the owner chose the book (2026-12-22).
    const dup = COMMON_MAGIC_ITEMS.filter((i) => i.duplicable).map((i) => i.id).sort()
    expect(dup).toEqual(
      [
        'mi-dispel-scroll',
        'mi-power-familiar',
        'mi-warrior-familiar',
        'mi-wizard-familiar',
      ].sort(),
    )
  })
  it('marks the army-pool duplicable exceptions (Runefang, Rune of Stone)', () => {
    // FAQ §19.3 (Runefangs) and §27.5 (armour Rune of Stone) are uniqueness exceptions.
    expect(ARMY_MAGIC_ITEMS['empire'].find((i) => i.id === 'mi-runefang')?.duplicable).toBe(true)
    expect(ARMY_MAGIC_ITEMS['dwarfs'].find((i) => i.id === 'mi-rune-of-stone')?.duplicable).toBe(true)
  })
  it('flags chaos-restricted duplicable items (Chaos Familiar, Chaos Armour) in the chaos pool', () => {
    const chaos = ARMY_MAGIC_ITEMS['chaos']
    const dup = new Set(chaos.filter((i) => i.duplicable).map((i) => i.id))
    expect(dup.has('mi-chaos-familiar')).toBe(true)
    expect(dup.has('mi-chaos-armour')).toBe(true)
  })
  it('prices the Staff of Nurgle at the 100 pts the book prints, not 0', () => {
    // Warhammer Magia printed p.44 = PDF 46 ("BÁCULO DE NURGLE 100 puntos") and the
    // summary table on printed p.75 = PDF 77 agree. It was the only 0-pt item.
    const staff = ARMY_MAGIC_ITEMS['chaos'].find((i) => i.id === 'mi-staff-of-nurgle')
    expect(staff?.points).toBe(100)
  })
})

describe('Phase 2 selection-rule data fixes', () => {
  it('Bretonnia: characters 0-75%, no war machines', () => {
    const c = getArmy('bretonnia')!.composition
    expect(c.maxCharactersPct).toBe(75)
    expect(c.maxWarMachinesPct).toBe(0)
  })

  it('Dogs of War: characters 0-35%, Regiments of Renown 65%+', () => {
    const c = getArmy('dogs-of-war')!.composition
    expect(c.maxCharactersPct).toBe(35)
    expect(c.minRegimentsPct).toBe(65)
  })

  it('Lizardmen: no war machines', () => {
    expect(getArmy('lizardmen')!.composition.maxWarMachinesPct).toBe(0)
  })

  it('Chaos Dwarfs: Battle Standard is 0-1', () => {
    const bsb = getArmy('chaos-dwarfs')!.units.find((u) => u.id === 'cd-battle-standard')!
    expect(bsb.max).toBe(1)
  })

  it('Chaos Dwarfs: Bull Centaurs may carry a magic standard', () => {
    const bc = getArmy('chaos-dwarfs')!.units.find((u) => u.id === 'cd-bull-centaurs')!
    expect(bc.specialRules).toContain('May carry a magic standard')
  })

  it('Undead: base Necromancer cannot upgrade to Level 4', () => {
    const necro = getArmy('undead')!.units.find((u) => u.id === 'ud-necromancer')!
    expect(necro.options!.map((o) => o.id)).not.toContain('wizard-l4')
  })

  it('Halflings: Archers are a selectable regiment, distinct from Poachers', () => {
    const halflings = getArmy('halflings')!
    const archers = halflings.units.find((u) => u.id === 'hf-archers')
    expect(archers, 'Archers unit should exist in the Halfling army').toBeDefined()
    expect(archers!.role).toBe('regiment')
    expect(archers!.pointsPerModel).toBe(4.5)
    // The book lists Archers separately from the skirmishing Poachers.
    expect(halflings.units.some((u) => u.id === 'hf-poachers')).toBe(true)
  })
})

describe('selectionRules survive army assembly', () => {
  it('Dwarfs: runesmith group cap is present with all three ranks', () => {
    const caps = getArmy('dwarfs')!.selectionRules?.unitGroupCaps
    expect(caps?.[0].ids).toEqual(
      expect.arrayContaining(['dw-runesmith', 'dw-master-runesmith', 'dw-rune-lord']),
    )
  })

  it('Vampire Counts: battle standard group cap is present', () => {
    const caps = getArmy('vampire-counts')!.selectionRules?.unitGroupCaps
    expect(caps?.[0].ids).toEqual(expect.arrayContaining(['vc-vampire-bsb', 'vc-wight-bsb']))
  })

  it('Wood Elves: Treeman ratio cap is present', () => {
    const caps = getArmy('wood-elves')!.selectionRules?.ratioCaps
    // Elfos Silvanos p.68 (OLD-73): one per 1,000 points, no ceiling ("hasta cinco" at 5,000).
    expect(caps?.find((c) => c.unitId === 'we-treeman')?.perPoints).toBe(1000)
    expect(caps?.find((c) => c.unitId === 'we-treeman')?.absoluteMax).toBeUndefined()
  })

  it('Lizardmen: Temple Guard per-Slann cap present and static max removed', () => {
    const liz = getArmy('lizardmen')!
    expect(liz.units.find((u) => u.id === 'lz-temple-guard')?.max).toBeUndefined()
    expect(liz.selectionRules?.ratioCaps?.some((c) => c.unitId === 'lz-temple-guard')).toBe(true)
  })

  it('Undead: Isabella requires Vlad', () => {
    const dep = getArmy('undead')!.selectionRules?.dependencies?.find((d) => d.unitId === 'ud-isabella-von-carstein')
    expect(dep?.requiresAnyOf).toContain('ud-vlad-von-carstein')
  })

  it('Dwarfs: Gotrek and Felix require each other (both directions)', () => {
    const deps = getArmy('dwarfs')!.selectionRules?.dependencies ?? []
    expect(deps.find((d) => d.unitId === 'dw-gotrek')?.requiresAnyOf).toContain('dw-felix')
    expect(deps.find((d) => d.unitId === 'dw-felix')?.requiresAnyOf).toContain('dw-gotrek')
  })

  it('Empire: Tzarina Katarin requires a Kislev regiment', () => {
    const dep = getArmy('empire')!.selectionRules?.dependencies?.find((d) => d.unitId === 'emp-zarina-katarin')
    expect(dep?.requiresAnyOf).toEqual(
      expect.arrayContaining(['emp-kislev-winged-lancers', 'emp-kislev-horse-archers']),
    )
  })

  it('High Elves: Korhil requires White Lions', () => {
    expect(getArmy('high-elves')!.units.find((u) => u.id === 'he-korhil')!.leads).toEqual(['he-white-lions'])
  })

  it('Orcs & Goblins: Doom Diver requires a common goblin unit', () => {
    const dep = getArmy('orcs-and-goblins')!.selectionRules?.dependencies?.find((d) => d.unitId === 'og-doom-diver')
    expect(dep?.requiresAnyOf).toEqual(expect.arrayContaining(['og-goblins', 'og-goblin-wolf-riders']))
  })

  it('Skaven: Plague Priest ratio cap is present (per Plague Monk regiment)', () => {
    const cap = getArmy('skaven')!.selectionRules?.ratioCaps?.find((c) => c.unitId === 'sk-plague-priest')
    expect(cap?.perUnit?.ids).toContain('sk-plague-monks')
  })

  it('Orcs & Goblins: Squig Hopper ratio cap counts models (per Night Goblin unit)', () => {
    const cap = getArmy('orcs-and-goblins')!.selectionRules?.ratioCaps?.find((c) => c.unitId === 'og-squig-hoppers')
    expect(cap?.countModels).toBe(true)
    expect(cap?.perUnit?.ids).toContain('og-night-goblins')
  })

  it('Skaven: Plague Censer Bearer ratio cap counts models, half per monk, capped at 10', () => {
    const cap = getArmy('skaven')!.selectionRules?.ratioCaps?.find((c) => c.unitId === 'sk-plague-censer-bearers')
    expect(cap?.absoluteMax).toBe(10)
    expect(cap?.perUnit?.countModels).toBe(true)
  })

  it('Orcs & Goblins: Night Goblin Shaman has the book p.18 mushroom rules, not the old power-dice tag', () => {
    const unit = getArmy('orcs-and-goblins')!.units.find((u) => u.id === 'og-shaman-night-goblin')!
    const rules = unit.specialRules ?? []
    expect(rules).toContain('Carries Shaman Mushrooms (1 per wizard level, each usable once per battle)')
    expect(rules).toContain('Eats a mushroom before the Magic phase: 1D6 extra magic cards, usable only by him')
    expect(rules).toContain('After eating a mushroom, -1 to the Mental Burst roll if he must test that phase')
    expect(rules).toContain('After eating a mushroom, may cast without Orcs & Goblins nearby (no energy source in 30cm = mushroom cards only)')
    expect(rules.some((r) => /power dice/i.test(r))).toBe(false)

    for (const r of rules.filter((r) => /mushroom/i.test(r))) {
      expect(RULE_PHRASE_ES[r], `missing ES translation for "${r}"`).toBeTruthy()
    }
  })

  it('Orcs & Goblins: Forest Goblin Shaman has the book p.19 spider-venom rules', () => {
    const unit = getArmy('orcs-and-goblins')!.units.find((u) => u.id === 'og-shaman-forest-goblin')!
    const rules = unit.specialRules ?? []
    expect(rules).toContain('Spider venom: +1 to the Mental Burst roll; a natural 6 counts as passing the Waaagh! check with no ill effect')
    expect(rules).toContain('Any failed Waaagh! check makes him stagger 2D6cm in a random direction')

    for (const r of [
      'Spider venom: +1 to the Mental Burst roll; a natural 6 counts as passing the Waaagh! check with no ill effect',
      'Any failed Waaagh! check makes him stagger 2D6cm in a random direction',
    ]) {
      expect(RULE_PHRASE_ES[r], `missing ES translation for "${r}"`).toBeTruthy()
    }
  })
})

describe('mounts & profiles', () => {
  it('Bretonnia: General offers a warhorse-or-monster mount list', () => {
    const general = getArmy('bretonnia')!.units.find((u) => u.id === 'br-general')!
    const ids = (general.mounts ?? []).map((m) => m.id)
    expect(ids).toEqual(expect.arrayContaining(['mount-warhorse', 'mount-pegasus', 'mount-dragon']))
    expect((general.mounts ?? []).find((m) => m.id === 'mount-warhorse')?.statLine?.M).toBe(8)
  })

  it('Bretonnia: mount-only monsters are no longer standalone monster entries', () => {
    const ids = new Set(getArmy('bretonnia')!.units.map((u) => u.id))
    expect(ids.has('br-pegasus')).toBe(false)
    expect(ids.has('br-unicorn')).toBe(false)
  })

  it('Bretonnia: a fixed-mount special character carries a display profile', () => {
    const louen = getArmy('bretonnia')!.units.find((u) => u.id === 'br-louen-leoncoeur')!
    expect(louen.profiles?.some((p) => /Hippogriff/i.test(p.name))).toBe(true)
  })

  it('High Elves: the Tiranoc Chariot shows chariot + steed profiles', () => {
    const chariot = getArmy('high-elves')!.units.find((u) => u.id === 'he-tiranoc-chariot')!
    const names = (chariot.profiles ?? []).map((p) => p.name)
    expect(names.some((n) => /Chariot/i.test(n))).toBe(true)
    expect(names.some((n) => /Steed/i.test(n))).toBe(true)
  })

  // Reino del Caos p.104/p.109 print only chassis, crew and beast rows; the old
  // top statLine was a Chaos Warrior default with S/T overrides that matched no
  // printed row, so these chariots show their labelled profiles alone.
  it('Chaos: chariots carry no unlabelled top statLine, only book profiles', () => {
    const chaos = getArmy('chaos')!
    for (const id of ['ch-chariot', 'ch-marauder-chariot', 'ch-beast-chariot']) {
      const u = chaos.units.find((x) => x.id === id)!
      expect(u.statLine, id).toBeUndefined()
      expect(u.profiles?.find((p) => p.name === 'Chariot')?.statLine, id).toEqual({ S: 7, T: 7, W: 3, I: 1 })
    }
  })

  // Every model in these regiments is a rider on a mount, so each must expose a
  // `mount` profile (rendered as the rider's second stat row: rider on top,
  // mount beneath). Keep this list in step with the army data.
  const CAVALRY_REGIMENTS = [
    'br-grail-knights', 'br-questing-knights', 'br-knights-of-the-realm', 'br-knights-errant', 'br-mounted-squires',
    'ch-knights', 'ch-swords-of-chaos-knights', 'ch-marauder-horsemen', 'ch-bloodletters-juggernaut',
    'cd-wolf-riders',
    'de-cold-one-knights', 'de-dark-riders',
    'dow-voland',
    'emp-white-wolf-knights', 'emp-panther-knights', 'emp-blazing-sun-knights', 'emp-reiksgard-knights',
    'emp-kislev-winged-lancers',
    'hf-battle-ram-riders', 'hf-goat-riders', 'hf-swan-riders', 'hf-eagle-riders',
    'he-dragon-princes', 'he-silver-helms', 'he-ellyrian-reavers',
    'lz-cold-one-riders', 'lz-terradons',
    'og-savage-boar-boyz', 'og-orc-boar-boyz', 'og-goblin-wolf-riders', 'og-forest-goblin-spider-riders',
    'ud-skeletal-cavalry',
    'vc-wight-cavalry',
    'we-wild-rider-knights', 'we-warhawk-riders',
  ]

  // OLD-8 — O&G characters may ride a chariot as a mount (book p.88).
  it('Orcs & Goblins: orc characters offer the Boar Chariot, goblins the Wolf Chariot', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const mountIds = (unitId: string) =>
      (orcs.units.find((u) => u.id === unitId)!.mounts ?? []).map((m) => m.id)
    expect(mountIds('og-warboss-orc')).toContain('mount-boar-chariot')
    expect(mountIds('og-warboss-goblin')).toContain('mount-wolf-chariot')
    expect(mountIds('og-warboss-forest-goblin')).toContain('mount-wolf-chariot')
    // Night Goblins: "a monster or chariot only" — the chariot but never a beast.
    expect(mountIds('og-warboss-night-goblin')).toContain('mount-wolf-chariot')
    expect(mountIds('og-warboss-night-goblin')).not.toContain('mount-giant-wolf')
    // OLD-11 — book p.81 "Monturas": the Orc Shaman rides the same list as
    // orc characters (War Boar or a monster/chariot), same as OLD-17's other
    // goblin shaman variants for their own mounts.
    expect(mountIds('og-shaman-orc')).toContain('mount-boar-chariot')
  })

  // OLD-11 — book p.81 "Monturas": Orco/Orco Salvaje shamans ride War Boar (+8)
  // or a monster/chariot; they never ride a Giant Wolf (that's the Goblin line).
  it('Orcs & Goblins: Orc and Savage Orc Shamans get War Boar/chariot mounts, never a Giant Wolf (p.81)', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const mountIds = (unitId: string) =>
      (orcs.units.find((u) => u.id === unitId)!.mounts ?? []).map((m) => m.id)
    for (const id of ['og-shaman-orc', 'og-shaman-savage-orc']) {
      expect(mountIds(id), id).toContain('mount-boar-chariot')
      expect(mountIds(id), id).toContain('mount-war-boar')
      expect(mountIds(id), id).not.toContain('mount-giant-wolf')
    }
  })

  // OLD-17 — book p.81 "Monturas" (Shamanes): Goblin → Giant Wolf +4, Forest
  // Goblin → Giant Spider +4, Night Goblin → none (monster or chariot only);
  // "Cualquier Shaman puede montar monstruo o ir en carruaje" — all three ride
  // the Goblin Wolf Chariot (never the Orc Boar Chariot), and only their own
  // beast (no cross-contamination between wolf/spider/boar).
  it('Orcs & Goblins: Goblin, Forest Goblin and Night Goblin Shamans get the Wolf Chariot and their own beast only (p.81)', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const mountIds = (unitId: string) =>
      (orcs.units.find((u) => u.id === unitId)!.mounts ?? []).map((m) => m.id)

    expect(mountIds('og-shaman-goblin')).toContain('mount-giant-wolf')
    expect(mountIds('og-shaman-goblin')).toContain('mount-wolf-chariot')
    expect(mountIds('og-shaman-goblin')).not.toContain('mount-giant-spider')
    expect(mountIds('og-shaman-goblin')).not.toContain('mount-war-boar')

    expect(mountIds('og-shaman-forest-goblin')).toContain('mount-giant-spider')
    expect(mountIds('og-shaman-forest-goblin')).toContain('mount-wolf-chariot')
    expect(mountIds('og-shaman-forest-goblin')).not.toContain('mount-giant-wolf')
    expect(mountIds('og-shaman-forest-goblin')).not.toContain('mount-war-boar')

    expect(mountIds('og-shaman-night-goblin')).toContain('mount-wolf-chariot')
    expect(mountIds('og-shaman-night-goblin')).not.toContain('mount-giant-wolf')
    expect(mountIds('og-shaman-night-goblin')).not.toContain('mount-giant-spider')
    expect(mountIds('og-shaman-night-goblin')).not.toContain('mount-war-boar')

    for (const id of ['og-shaman-goblin', 'og-shaman-forest-goblin', 'og-shaman-night-goblin']) {
      expect(mountIds(id), id).not.toContain('mount-boar-chariot')
    }
  })

  // OLD-9 — book p.80 "Jefes" table: HP4/F5/I3/A2 (Black Orc), HP4/F4/I3/A2 (Orc,
  // Savage Orc), HP4/F4/I3/A2 (Goblin, Forest Goblin, Night Goblin). Regression
  // guard for the mistranscribed HP/F/I values fixed by this issue.
  it('Orcs & Goblins: Boss (Jefe) statlines match the book p.80 table', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const statLine = (unitId: string) => orcs.units.find((u) => u.id === unitId)!.statLine
    expect(statLine('og-boss-black-orc')).toEqual({ M: 4, WS: 5, BS: 4, S: 5, T: 4, W: 1, I: 3, A: 2, Ld: 8 })
    for (const id of ['og-boss-orc', 'og-boss-savage-orc']) {
      expect(statLine(id), id).toEqual({ M: 4, WS: 4, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 7 })
    }
    for (const id of ['og-boss-goblin', 'og-boss-forest-goblin', 'og-boss-night-goblin']) {
      expect(statLine(id), id).toEqual({ M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 })
    }
  })

  // OLD-18 — book p.79 "Señor de la Guerra" table, corroborated by the p.98
  // reference table. The nine book columns are M / HA / HP / F / R / H / I / A / L;
  // the original transcription dropped H, so I and A landed one column out (I 3 /
  // A 5 instead of I 5 / A 4). Regression guard for those two columns.
  it('Orcs & Goblins: Warboss (Señor de la Guerra) statlines match the book p.79 table', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const statLine = (unitId: string) => orcs.units.find((u) => u.id === unitId)!.statLine
    expect(statLine('og-warboss-black-orc')).toEqual({ M: 4, WS: 7, BS: 6, S: 5, T: 5, W: 3, I: 5, A: 4, Ld: 10 })
    for (const id of ['og-warboss-orc', 'og-warboss-savage-orc']) {
      expect(statLine(id), id).toEqual({ M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 9 })
    }
    for (const id of ['og-warboss-goblin', 'og-warboss-forest-goblin', 'og-warboss-night-goblin']) {
      expect(statLine(id), id).toEqual({ M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 7 })
    }
  })

  // OLD-18 — book pp.90-93 "Personajes especiales". Same dropped-H column shift as
  // the Warbosses above. Skarsnik's row carries an extra caveat: both transcription
  // passes misread it and it was resolved by re-reading the scan at 400 DPI, so his
  // I 6 / A 4 is deliberate and not a typo for I 3 / A 6.
  it('Orcs & Goblins: special character statlines match the book pp.90-93 tables', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const statLine = (unitId: string) => orcs.units.find((u) => u.id === unitId)!.statLine
    expect(statLine('og-azhag'), 'Azhag el Carnicero (p.90)').toEqual({ M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 })
    expect(statLine('og-oglok'), 'Oglok el Horrible (p.90)').toEqual({ M: 4, WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 4, Ld: 9 })
    expect(statLine('og-grom'), 'Grom el Panzudo (p.91)').toEqual({ M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 7 })
    expect(statLine('og-gorbad'), 'Gorbad Garra de Hierro (p.91)').toEqual({ M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 })
    expect(statLine('og-gorfang'), 'Gorfang Rotgut (p.92)').toEqual({ M: 4, WS: 5, BS: 5, S: 5, T: 5, W: 3, I: 4, A: 3, Ld: 8 })
    expect(statLine('og-morglum'), 'Morglum Quiebracuellos (p.92)').toEqual({ M: 4, WS: 7, BS: 6, S: 5, T: 5, W: 3, I: 5, A: 4, Ld: 10 })
    expect(statLine('og-skarsnik'), 'Skarsnik (p.93)').toEqual({ M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 9 })
  })

  // OLD-20 — book p.79 "Señor de la Guerra" mount table, read straight off the PDF
  // scan and corroborated by the p.73/p.74 bestiary rows, both p.82 rider entries,
  // the two p.88 chariots and the p.98 reference table. Same dropped-H column shift
  // as OLD-18, except on mounts it moved HA as well as I: the War Boar read
  // HA 3 / I 2 for HA 4 / I 3, the Giant Wolf HA 3 for HA 4. Every boar and wolf
  // profile in the army shares one constant, so this walks all of them at once —
  // character mounts, cavalry steeds and chariot draught teams alike.
  it('Orcs & Goblins: every War Boar and Giant Wolf profile matches the book p.79 mount table', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const WAR_BOAR = { M: 7, WS: 4, BS: 0, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 3 }
    const GIANT_WOLF = { M: 9, WS: 4, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 3 }

    // Collect every beast profile the army exposes, wherever it hangs.
    const beasts: { where: string; name: string; statLine: unknown }[] = []
    for (const unit of orcs.units) {
      if (unit.mount) beasts.push({ where: `${unit.id}.mount`, name: unit.mount.name, statLine: unit.mount.statLine })
      for (const p of unit.profiles ?? []) beasts.push({ where: `${unit.id}.profiles`, name: p.name, statLine: p.statLine })
      for (const m of unit.mounts ?? []) {
        if (m.statLine) beasts.push({ where: `${unit.id}.mounts.${m.id}`, name: m.name, statLine: m.statLine })
        for (const p of m.profiles ?? []) beasts.push({ where: `${unit.id}.mounts.${m.id}.profiles`, name: p.name, statLine: p.statLine })
      }
    }

    const boars = beasts.filter((b) => /Boar/.test(b.name) && !/Chariot/.test(b.name))
    const wolves = beasts.filter((b) => /Wolf|Wolves/.test(b.name) && !/Chariot/.test(b.name))
    // Guard the guard: if the data stops exposing these, the loops below pass vacuously.
    expect(boars.length, 'War Boar profiles found').toBeGreaterThan(0)
    expect(wolves.length, 'Giant Wolf profiles found').toBeGreaterThan(0)

    for (const b of boars) expect(b.statLine, `${b.name} @ ${b.where}`).toEqual(WAR_BOAR)
    // Grom's own page (p.91) prints his wolves with T 4 (OLD-73); every other page prints T 3.
    const GROM_WOLF = { ...GIANT_WOLF, T: 4 }
    for (const w of wolves) {
      const expected = w.where === 'og-grom.profiles' ? GROM_WOLF : GIANT_WOLF
      expect(w.statLine, `${w.name} @ ${w.where}`).toEqual(expected)
    }
    expect(wolves.some((w) => w.where === 'og-grom.profiles'), "Grom's wolf found").toBe(true)
  })

  // OLD-19 — book printed p.78 "LISTA DE EQUIPO" (PDF page 80), the table of
  // "todas las armas y armaduras normales con que puede equiparse un personaje
  // Orco o Goblin". The first hand weapon is free and is already each character's
  // base equipment, so only the nine paid rows are offered. The Warboss (p.79),
  // Battle Standard (p.79) and Big Boss (p.80) may take "cualquier arma o
  // armadura" from it, and the Boss (p.80) is equipped as his regiment but
  // priced from this same table.
  const OG_EQUIPMENT_LIST: [string, number][] = [
    ['add-hand-weapon', 1],
    ['two-hand', 2],
    ['spear', 1],
    ['halberd', 2],
    ['bow', 2],
    ['short-bow', 1],
    ['crossbow', 3],
    ['shield', 1],
    ['light-armour', 2],
  ]

  // OLD-29 — the Shaman (p.81) is limited to "cualquiera de las armas o
  // armaduras permitidas al tipo de tropas indicadas en esta lista", and a
  // Shaman's troop type never permits shield or light armour: shamans of any
  // kind offer the same seven weapon rows but not those two.
  const OG_SHAMAN_EQUIPMENT_LIST = OG_EQUIPMENT_LIST.filter(([id]) => id !== 'shield' && id !== 'light-armour')

  it('Orcs & Goblins: Warboss, Battle Standard and Big Boss offer the full p.78 Equipment List at book prices', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const characters = orcs.units.filter(
      (u) =>
        u.isCharacter &&
        !(u.specialRules ?? []).some((r) => r.startsWith('Special character')) &&
        !u.id.startsWith('og-shaman-') &&
        // A Boss takes his regiment's kit (p.80).
        !u.takesRegimentKit,
    )
    // 6 Warbosses + 6 Battle Standards + 6 Big Bosses.
    expect(characters.length, 'non-special, non-Shaman O&G characters').toBe(18)

    for (const unit of characters) {
      const opts = unit.options ?? []
      for (const [id, points] of OG_EQUIPMENT_LIST) {
        const opt = opts.find((o) => o.id === id)
        expect(opt, `${unit.id} offers ${id}`).toBeDefined()
        expect(opt!.pointsPerModel, `${unit.id} ${id} cost`).toBe(points)
        // Characters are single models; the list price must not be a flat
        // per-unit charge or a model-cost multiple.
        expect(opt!.flat ?? false, `${unit.id} ${id} flat`).toBe(false)
        expect(opt!.timesModelCost, `${unit.id} ${id} timesModelCost`).toBeUndefined()
      }
    }
  })

  it('Orcs & Goblins: Shamans offer the p.78 Equipment List minus shield and light armour (OLD-29)', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const shamans = orcs.units.filter((u) => u.isCharacter && u.id.startsWith('og-shaman-'))
    expect(shamans.length, 'O&G Shamans').toBe(5)

    for (const unit of shamans) {
      const opts = unit.options ?? []
      for (const [id, points] of OG_SHAMAN_EQUIPMENT_LIST) {
        const opt = opts.find((o) => o.id === id)
        expect(opt, `${unit.id} offers ${id}`).toBeDefined()
        expect(opt!.pointsPerModel, `${unit.id} ${id} cost`).toBe(points)
        expect(opt!.flat ?? false, `${unit.id} ${id} flat`).toBe(false)
        expect(opt!.timesModelCost, `${unit.id} ${id} timesModelCost`).toBeUndefined()
      }
      expect(opts.find((o) => o.id === 'shield'), `${unit.id} must not offer shield`).toBeUndefined()
      expect(opts.find((o) => o.id === 'light-armour'), `${unit.id} must not offer light armour`).toBeUndefined()
    }
  })

  // The book gives special characters a fixed kit in their own "ARMAS Y ARMADURA"
  // paragraph (Azhag light armour + shield, Grom light armour + Elf-Biter, …), so
  // they must NOT inherit the free-choice Equipment List.
  it('Orcs & Goblins: special characters keep their fixed book kit, no Equipment List', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const specials = orcs.units.filter((u) =>
      (u.specialRules ?? []).some((r) => r.startsWith('Special character')),
    )
    expect(specials.length, 'O&G special characters').toBe(7)
    for (const unit of specials) {
      const ids = (unit.options ?? []).map((o) => o.id)
      for (const [id] of OG_EQUIPMENT_LIST) {
        expect(ids, `${unit.id} must not offer ${id}`).not.toContain(id)
      }
    }
  })

  // OLD-12 — book p.81 "Shamanes Orcos" table: each wizard level has its own
  // full profile (Shaman / Paladín / Maestro / Gran Shaman), and "Los Orcos
  // Salvajes usan los atributos de los Shamanes Orcos" — the Savage Orc Shaman
  // shares the same four rows. Level 1 is the unit's base statLine; levels 2-4
  // are replacement statLines on the wizard-level options.
  it('Orcs & Goblins: Orc and Savage Orc Shaman statlines scale per the book p.81 table', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const rows = {
      l1: { M: 4, WS: 3, BS: 3, S: 3, T: 5, W: 1, I: 3, A: 1, Ld: 7 },
      l2: { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 2, I: 3, A: 1, Ld: 7 },
      l3: { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 3, I: 4, A: 2, Ld: 7 },
      l4: { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 4, I: 5, A: 3, Ld: 8 },
    }
    for (const id of ['og-shaman-orc', 'og-shaman-savage-orc']) {
      const shaman = orcs.units.find((u) => u.id === id)!
      const level = (opt: string) => (shaman.options ?? []).find((o) => o.id === opt)
      expect(shaman.statLine, `${id} base (level 1)`).toEqual(rows.l1)
      expect(level('wizard-l2')?.statLine, `${id} wizard-l2`).toEqual(rows.l2)
      expect(level('wizard-l3')?.statLine, `${id} wizard-l3`).toEqual(rows.l3)
      expect(level('wizard-l4')?.statLine, `${id} wizard-l4`).toEqual(rows.l4)
    }
  })

  // OLD-13 — book p.81 "Shamanes Goblins" table: each wizard level has its
  // own full profile (Shaman / Paladín / Maestro / Gran Shaman), shared by
  // the Goblin, Forest Goblin and Night Goblin Shamans alike. Level 1 is the
  // unit's base statLine; levels 2-4 are replacement statLines on the
  // wizard-level options.
  it('Orcs & Goblins: Goblin, Forest Goblin and Night Goblin Shaman statlines scale per the book p.81 table', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const rows = {
      l1: { M: 4, WS: 2, BS: 3, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 5 },
      l2: { M: 4, WS: 2, BS: 3, S: 4, T: 4, W: 2, I: 3, A: 1, Ld: 5 },
      l3: { M: 4, WS: 2, BS: 3, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 5 },
      l4: { M: 4, WS: 2, BS: 3, S: 4, T: 4, W: 4, I: 5, A: 3, Ld: 6 },
    }
    for (const id of ['og-shaman-goblin', 'og-shaman-forest-goblin', 'og-shaman-night-goblin']) {
      const shaman = orcs.units.find((u) => u.id === id)!
      const level = (opt: string) => (shaman.options ?? []).find((o) => o.id === opt)
      expect(shaman.statLine, `${id} base (level 1)`).toEqual(rows.l1)
      expect(level('wizard-l2')?.statLine, `${id} wizard-l2`).toEqual(rows.l2)
      expect(level('wizard-l3')?.statLine, `${id} wizard-l3`).toEqual(rows.l3)
      expect(level('wizard-l4')?.statLine, `${id} wizard-l4`).toEqual(rows.l4)
    }
  })

  // p.79 "Monturas: mismas que el Señor de la Guerra" — every BSB shares its
  // Warlord's mount list (beast + chariot + monsters).
  it('Orcs & Goblins: BSBs get the same mounts as their Warlord', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const mountIds = (unitId: string) =>
      (orcs.units.find((u) => u.id === unitId)!.mounts ?? []).map((m) => m.id)
    for (const id of ['og-bsb-black-orc', 'og-bsb-orc', 'og-bsb-savage-orc']) {
      expect(mountIds(id), id).toEqual(mountIds('og-warboss-orc'))
      expect(mountIds(id), id).toContain('mount-boar-chariot')
    }
    expect(mountIds('og-bsb-goblin')).toEqual(mountIds('og-warboss-goblin'))
    expect(mountIds('og-bsb-forest-goblin')).toEqual(mountIds('og-warboss-forest-goblin'))
    expect(mountIds('og-bsb-night-goblin')).toEqual(mountIds('og-warboss-night-goblin'))
    for (const id of ['og-bsb-goblin', 'og-bsb-forest-goblin', 'og-bsb-night-goblin']) {
      expect(mountIds(id), id).toContain('mount-wolf-chariot')
    }
    expect(mountIds('og-bsb-night-goblin')).not.toContain('mount-giant-wolf')
  })

  it('Orcs & Goblins: chariot mounts expose crew/beast/chassis profiles and nested options', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const warboss = orcs.units.find((u) => u.id === 'og-warboss-orc')!
    const chariot = (warboss.mounts ?? []).find((m) => m.id === 'mount-boar-chariot')!
    expect(chariot.points).toBe(81)
    expect((chariot.profiles ?? []).map((p) => p.name)).toEqual(['2 Orc crew', '2 War Boars', 'Chariot'])
    expect((chariot.profiles ?? []).find((p) => p.name === 'Chariot')?.statLine).toEqual({ S: 7, T: 7, W: 3, I: 1 })
    expect((chariot.options ?? []).map((o) => o.id)).toEqual([
      'mount-boar-chariot-crew3',
      'mount-boar-chariot-crew4',
      'mount-boar-chariot-shields',
      'mount-boar-chariot-bows',
      'mount-boar-chariot-scythes',
    ])
  })

  it('Orcs & Goblins: the standalone chariots carry the full chassis row (S7 T7 W3 I1)', () => {
    const orcs = getArmy('orcs-and-goblins')!
    for (const id of ['og-orc-boar-chariot', 'og-goblin-wolf-chariot']) {
      const unit = orcs.units.find((u) => u.id === id)!
      const chassis = (unit.profiles ?? []).find((p) => p.name === 'Chariot')
      expect(chassis?.statLine, `${id} chassis`).toEqual({ S: 7, T: 7, W: 3, I: 1 })
    }
  })

  // OLD-23 — the standalone chariot war machines (bought as their own roster
  // entry, distinct from ORC_BOAR_CHARIOT_MOUNT / GOBLIN_WOLF_CHARIOT_MOUNT
  // above, which are for a character riding one as a mount) must expose the
  // same upgrades — extra crew, crew shields/short bows, an extra draft beast
  // (Goblin only) and scythed wheels — as real priced `options`, not just
  // cost figures mentioned in `specialRules` free text.
  it('Orcs & Goblins: the standalone chariots have real priced options, not just flavor text', () => {
    const orcs = getArmy('orcs-and-goblins')!
    const boarChariot = orcs.units.find((u) => u.id === 'og-orc-boar-chariot')!
    expect((boarChariot.options ?? []).map((o) => o.id)).toEqual([
      'og-orc-chariot-crew3',
      'og-orc-chariot-crew4',
      'og-orc-chariot-shields',
      'og-orc-chariot-bows',
      'og-orc-chariot-scythes',
    ])
    const boarPoints = Object.fromEntries((boarChariot.options ?? []).map((o) => [o.id, o.pointsPerModel]))
    expect(boarPoints).toEqual({
      'og-orc-chariot-crew3': 7.5,
      'og-orc-chariot-crew4': 7.5,
      'og-orc-chariot-shields': 1,
      'og-orc-chariot-bows': 1,
      'og-orc-chariot-scythes': 20,
    })
    // specialRules no longer states these as free-text-only costs.
    expect((boarChariot.specialRules ?? []).join(' ')).not.toMatch(/pts|points/)

    const wolfChariot = orcs.units.find((u) => u.id === 'og-goblin-wolf-chariot')!
    expect((wolfChariot.options ?? []).map((o) => o.id)).toEqual([
      'og-goblin-chariot-crew3',
      'og-goblin-chariot-crew4',
      'og-goblin-chariot-wolf3',
      'og-goblin-chariot-shields',
      'og-goblin-chariot-bows',
      'og-goblin-chariot-scythes',
    ])
    const wolfPoints = Object.fromEntries((wolfChariot.options ?? []).map((o) => [o.id, o.pointsPerModel]))
    expect(wolfPoints).toEqual({
      'og-goblin-chariot-crew3': 3.5,
      'og-goblin-chariot-crew4': 3.5,
      'og-goblin-chariot-wolf3': 4,
      'og-goblin-chariot-shields': 0.5,
      'og-goblin-chariot-bows': 0.5,
      'og-goblin-chariot-scythes': 20,
    })
    expect((wolfChariot.specialRules ?? []).join(' ')).not.toMatch(/pts|points/)

    // Same book values as the character-mount versions of these chariots.
    const mountBoar = orcs.units.find((u) => u.id === 'og-warboss-orc')!.mounts!.find((m) => m.id === 'mount-boar-chariot')!
    const mountWolf = orcs.units.find((u) => u.id === 'og-warboss-goblin')!.mounts!.find((m) => m.id === 'mount-wolf-chariot')!
    expect(boarPoints['og-orc-chariot-scythes']).toBe(mountBoar.options!.find((o) => o.id === 'mount-boar-chariot-scythes')!.pointsPerModel)
    expect(wolfPoints['og-goblin-chariot-scythes']).toBe(mountWolf.options!.find((o) => o.id === 'mount-wolf-chariot-scythes')!.pointsPerModel)
  })

  it('every cavalry regiment carries a rider + mount two-row profile', () => {
    const byId = new Map(ARMIES.flatMap((a) => a.units.map((u) => [u.id, u] as const)))
    for (const id of CAVALRY_REGIMENTS) {
      const unit = byId.get(id)
      expect(unit, `cavalry regiment '${id}' no longer exists`).toBeDefined()
      // Rider row: the unit's own statLine.
      expect(unit!.statLine, `${id} is missing the rider statLine`).toBeDefined()
      // Mount row: a named profile with at least a Movement value.
      expect(unit!.mount, `${id} is missing its mount profile`).toBeDefined()
      expect(unit!.mount!.name.length, `${id} mount has no name`).toBeGreaterThan(0)
      expect(unit!.mount!.statLine.M, `${id} mount has no Movement`).toBeGreaterThan(0)
    }
  })
})

describe('lores of magic wiring', () => {
  for (const army of ARMIES) {
    for (const unit of army.units) {
      if (unit.lores) {
        it(`${army.id}/${unit.id}: every lore id resolves and the list is non-empty`, () => {
          expect(unit.lores!.length).toBeGreaterThan(0)
          for (const id of unit.lores!) {
            expect(MAGIC_LORES[id], `${unit.id} references unknown lore '${id}'`).toBeDefined()
          }
        })
      }
      // Every wizard-rank character must declare at least one lore to choose from.
      if (unit.characterRank?.startsWith('wizard')) {
        it(`${army.id}/${unit.id}: wizard declares at least one lore`, () => {
          expect(unit.lores && unit.lores.length > 0, `${unit.id} is a wizard but has no lores`).toBe(true)
        })
      }
    }
  }
})

describe('OLD-22: Ogres are a Regiment, not a Monster', () => {
  const og = getArmy('orcs-and-goblins')!
  const ogres = og.units.find((u) => u.id === 'og-ogres')

  it('og-ogres has role "regiment" and keeps its book-accurate points/stats/options', () => {
    expect(ogres, 'og-ogres not found').toBeDefined()
    expect(ogres!.role).toBe('regiment')
    expect(ogres!.pointsPerModel).toBe(40)
    // PDF p.86: M15 HA3 HP2 F4 R5 H3 I3 A2 L7 — unchanged by the category move.
    expect(ogres!.statLine).toEqual({ M: 6, WS: 3, BS: 2, S: 4, T: 5, W: 3, I: 3, A: 2, Ld: 7 })
    // Book options preserved, PLUS the standard bearer + musician that
    // withCommandGroups auto-adds to every multi-model regiment (see below).
    expect((ogres!.options ?? []).map((o) => o.id).sort()).toEqual(
      ['add-hand-weapon', 'halberd', 'light-armour', 'two-hand', 'musician', 'standard'].sort(),
    )
  })

  it('forms a normal rank and file, so the auto command group applies (noCommand unset)', () => {
    // Unlike Fanatics/Squig Hoppers (individual models hidden in another unit),
    // Ogres are an ordinary mercenary regiment in the 5th-edition army book —
    // withCommandGroups in armies/index.ts treats them like any other
    // multi-model regiment and adds a standard bearer + musician option.
    expect(ogres!.noCommand).toBeUndefined()
    expect((ogres!.options ?? []).map((o) => o.id)).toEqual(
      expect.arrayContaining(['standard', 'musician']),
    )
  })

  it('counts toward the Regiments cap and NOT the Monsters cap in the Muster Check', () => {
    const roster: Roster = {
      id: 'r',
      name: 'Ogres test',
      armyId: 'orcs-and-goblins',
      pointsLimit: 1000,
      entries: [{ id: '1', unitId: 'og-ogres', size: 3, optionIds: [], magicItemIds: [] }],
    }
    const points = entryPoints(roster.entries[0], og, roster.entries)
    expect(points).toBe(120) // 3 * 40, no options bought

    const s = summarize(roster, og)
    expect(s.caps.regiments.points).toBe(points)
    expect(s.caps.monsters.points).toBe(0)
  })
})

describe('OLD-30: Ogres take the normal 5-model regiment minimum', () => {
  const og = getArmy('orcs-and-goblins')!
  const ogres = og.units.find((u) => u.id === 'og-ogres')

  it('minSize: 5 — the PEÑAS floor, which the Ogres entry never exempts', () => {
    // PDF p.82 (PEÑAS header): a regiment has no maximum size, but every unit
    // must be at least 5 models "unless stated otherwise". On p.86 three of the
    // four mercenary entries state otherwise — Giants ("units of fewer than
    // five"), Trolls ("below the normal minimum of five") and Snotlings (their
    // own per-base organisation) — and Ogres do not. So the default applies.
    //
    // OLD-22 moved this entry from Monster to Regiment but left minSize: 1
    // behind, which let a "regiment" of a single Ogre still buy the full
    // command group withCommandGroups gives it (2x a fully equipped model each).
    expect(ogres!.minSize).toBe(5)
  })

  it('a lone Ogre is now flagged, a unit of 5 is clean', () => {
    const roster = (size: number): Roster => ({
      id: 'r',
      name: 'Ogre minimum',
      armyId: 'orcs-and-goblins',
      pointsLimit: 3000,
      entries: [
        { id: 'gen', unitId: 'og-warboss-orc', size: 1, optionIds: [], magicItemIds: [], isGeneral: true },
        { id: 'boyz', unitId: 'og-orc-boyz', size: 30, optionIds: [], magicItemIds: [] },
        { id: 'ogres', unitId: 'og-ogres', size, optionIds: [], magicItemIds: [] },
      ],
    })

    const lone = validateRoster(roster(1), og, 'en').filter((v) => v.rule === 'min-size')
    expect(lone).toHaveLength(1)
    expect(lone[0].entryId).toBe('ogres')
    expect(lone[0].message).toContain('below the minimum of 5')

    expect(validateRoster(roster(5), og, 'en').filter((v) => v.rule === 'min-size')).toEqual([])
  })
})

describe('OLD-27: Giants are a Regiment, not a Monster', () => {
  const og = getArmy('orcs-and-goblins')!
  const giant = og.units.find((u) => u.id === 'og-giant')

  it('og-giant has role "regiment" and keeps its book-accurate points/stats/specialRules', () => {
    expect(giant, 'og-giant not found').toBeDefined()
    expect(giant!.role).toBe('regiment')
    expect(giant!.pointsPerModel).toBe(200)
    // PDF p.86: M15 HA3 HP3 F7 R6 H6 I3 A– L6 (special attacks) — unchanged by the category move.
    expect(giant!.statLine).toEqual({ M: 6, WS: 3, BS: 3, S: 7, T: 6, W: 6, I: 3, A: 1, Ld: 6 })
    expect(giant!.specialRules).toEqual([
      'Large target', 'Causes terror', 'Special attacks (club, jump, etc.)', 'May form units of fewer than 5',
    ])
  })

  it('minSize: 1 — "may form units of fewer than 5" is an exemption from the normal 5-model floor', () => {
    // The entry's own specialRules text ("May form units of fewer than 5") only
    // makes sense as an explicit exemption from a normal regiment's minSize: 5
    // (see e.g. og-orc-boyz, og-goblins above) — a lone Giant must be legal.
    expect(giant!.minSize).toBe(1)
  })

  it('noCommand: true — a lone monstrous model, not rank-and-file, so no auto command group', () => {
    // Unlike og-ogres (an ordinary mercenary troop regiment, correctly left
    // WITHOUT noCommand in OLD-22), a Giant has no shield/hand-weapon kit at
    // all — Large target/terror/special attacks stand in for normal equipment,
    // the same shape as og-night-goblin-fanatics/og-squig-hoppers (individual
    // models, both noCommand: true).
    expect(giant!.noCommand).toBe(true)
    expect((giant!.options ?? []).map((o) => o.id)).not.toEqual(
      expect.arrayContaining(['standard', 'musician']),
    )
  })

  it('counts toward the Regiments cap and NOT the Monsters cap in the Muster Check', () => {
    const roster: Roster = {
      id: 'r',
      name: 'Giants test',
      armyId: 'orcs-and-goblins',
      pointsLimit: 1000,
      entries: [{ id: '1', unitId: 'og-giant', size: 2, optionIds: [], magicItemIds: [] }],
    }
    const points = entryPoints(roster.entries[0], og, roster.entries)
    expect(points).toBe(400) // 2 * 200, no options

    const s = summarize(roster, og)
    expect(s.caps.regiments.points).toBe(points)
    expect(s.caps.monsters.points).toBe(0)
  })
})

describe('OLD-28: Trolls and Snotlings are Regiments, not Monsters', () => {
  const og = getArmy('orcs-and-goblins')!
  const trolls = og.units.find((u) => u.id === 'og-trolls')
  const snotlings = og.units.find((u) => u.id === 'og-snotlings')

  // The book's own CONTENIDO page (printed p.2) files both under PEÑAS —
  // "TROLLS ... 86", "SNOTLINGS ... 86" — while LISTA DE MONSTRUOS is a
  // separate section on p.89. Same mistake OLD-27 fixed for the Giant.
  it('og-trolls is a regiment and keeps its book-accurate points and stats', () => {
    expect(trolls, 'og-trolls not found').toBeDefined()
    expect(trolls!.role).toBe('regiment')
    expect(trolls!.pointsPerModel).toBe(65)
    // PDF p.86 and Bestiary p.75 agree: M15 HA3 HP1 F5 R4 H3 I1 A3 L4.
    expect(trolls!.statLine).toEqual({ M: 6, WS: 3, BS: 1, S: 5, T: 4, W: 3, I: 1, A: 3, Ld: 4 })
  })

  it('og-snotlings is a regiment and keeps its book-accurate points and stats', () => {
    expect(snotlings, 'og-snotlings not found').toBeDefined()
    expect(snotlings!.role).toBe('regiment')
    expect(snotlings!.pointsPerModel).toBe(15)
    // PDF p.86 and Bestiary p.72: M10 HA2 HP2 F1 R1 H3 I3 A3 L4, per base.
    expect(snotlings!.statLine).toEqual({ M: 4, WS: 2, BS: 2, S: 1, T: 1, W: 3, I: 3, A: 3, Ld: 4 })
  })

  it('minSize: 1 — the book exempts both from the normal five-model floor', () => {
    // Trolls, p.86: "el número de Trolls en una unidad puede ser inferior al
    // mínimo normal de cinco miniaturas [...] Podrías, por ejemplo, tener sólo
    // un Troll en tu ejército y contaría como una unidad él solo."
    // Snotlings, p.86: organised by bases, "si tienes tan sólo una peana de
    // Snotlings, ésta contará como una unidad por sí misma."
    expect(trolls!.minSize).toBe(1)
    expect(snotlings!.minSize).toBe(1)
  })

  it('noCommand: true on both — no auto standard bearer or musician', () => {
    // Trolls follow the criterion OLD-27 set for the Giant: the entry has no
    // equipment at all ("Los Trolls no necesitan armas para luchar"), so it is
    // not the rank-and-file troop regiment og-ogres is (hand weapon + four
    // equipment options, command group correctly kept in OLD-22/OLD-30).
    // Snotlings, Bestiary p.72 (OFICIALES): "Los héroes no pueden ni unirse ni
    // actuar como oficiales de las unidades de Snotlings [...] están demasiado
    // excitados como para entender incluso las órdenes más simples."
    expect(trolls!.noCommand).toBe(true)
    expect(snotlings!.noCommand).toBe(true)
    for (const u of [trolls!, snotlings!]) {
      expect((u.options ?? []).map((o) => o.id)).not.toEqual(
        expect.arrayContaining(['standard', 'musician']),
      )
    }
  })

  it('the three troll types are free, mutually exclusive options', () => {
    // p.86: "cualquiera de los tres tipos: Trolls, Trolls de Río, y Trolls de
    // Piedra", all at the same 65 pts/model — the type is a choice, not an
    // upgrade — and "los Trolls deben estar organizados en unidades del mismo
    // tipo", hence one shared exclusiveGroup.
    const types = (trolls!.options ?? []).filter((o) => o.exclusiveGroup === 'troll-type')
    expect(types.map((o) => o.id)).toEqual(['troll-type-common', 'troll-type-river', 'troll-type-stone'])
    for (const o of types) {
      expect(o.pointsPerModel).toBe(0)
      expect(o.description, `${o.id} needs an English rule summary`).toBeTruthy()
      expect(o.descEs, `${o.id} needs a Spanish rule summary`).toBeTruthy()
    }
    // The book gives Trolls no equipment options at all, so the type choice is
    // the entry's whole option list.
    expect(trolls!.options).toHaveLength(3)
    // Snotlings get none whatsoever.
    expect(snotlings!.options ?? []).toHaveLength(0)
  })

  it('picking a troll type costs nothing; picking two is flagged', () => {
    const roster = (optionIds: string[]): Roster => ({
      id: 'r',
      name: 'Troll types',
      armyId: 'orcs-and-goblins',
      pointsLimit: 3000,
      entries: [
        { id: 'gen', unitId: 'og-warboss-orc', size: 1, optionIds: [], magicItemIds: [], isGeneral: true },
        { id: 'trolls', unitId: 'og-trolls', size: 3, optionIds, magicItemIds: [] },
      ],
    })

    expect(entryPoints(roster(['troll-type-stone']).entries[1], og, [])).toBe(195) // 3 * 65, type is free

    const groupViolations = (optionIds: string[]) =>
      validateRoster(roster(optionIds), og, 'en').filter((v) => v.rule === 'options-exclusive-group')
    expect(groupViolations(['troll-type-stone'])).toEqual([])
    const both = groupViolations(['troll-type-river', 'troll-type-stone'])
    expect(both).toHaveLength(1)
    expect(both[0].entryId).toBe('trolls')
    // The group is a property of the whole unit, not of one model, so the
    // message may not reuse the per-model Mark-of-Chaos wording — and it must
    // never leak the raw group id ('troll-type') to the user.
    expect(both[0].message).toBe('Trolls: the whole unit must be one troll type (2 selected).')
    const es = validateRoster(roster(['troll-type-river', 'troll-type-stone']), og, 'es')
      .filter((v) => v.rule === 'options-exclusive-group')
    expect(es[0].message).toBe('Trolls: toda la unidad debe ser de un solo tipo de troll (hay 2 seleccionados).')
  })

  it('both count toward the Regiments cap and NOT the Monsters cap', () => {
    const roster: Roster = {
      id: 'r',
      name: 'Mercenaries',
      armyId: 'orcs-and-goblins',
      pointsLimit: 1000,
      entries: [
        { id: 't', unitId: 'og-trolls', size: 3, optionIds: [], magicItemIds: [] },
        { id: 's', unitId: 'og-snotlings', size: 4, optionIds: [], magicItemIds: [] },
      ],
    }
    const s = summarize(roster, og)
    expect(s.caps.regiments.points).toBe(3 * 65 + 4 * 15) // 255
    expect(s.caps.monsters.points).toBe(0)
  })
})

describe('OLD-25: war-machine crew equipment is a real priced option', () => {
  // A war machine is a SINGLE-MODEL entry to entryPoints (only role 'regiment'
  // multiplies by size), so an upgrade the book prices "per crew model" has to
  // be stored flat, already multiplied by the fixed crew the book gives the
  // machine. Encoded per-model it would charge one model's worth.
  const crewOption = (armyId: string, unitId: string) => {
    const army = getArmy(armyId)!
    const unit = army.units.find((u) => u.id === unitId)
    expect(unit, `${unitId} not found`).toBeDefined()
    const opt = (unit!.options ?? []).find((o) => o.id === 'light-armour')
    expect(opt, `${unitId} should offer crew light armour`).toBeDefined()
    return { army, unit: unit!, opt: opt! }
  }

  const withOption = (armyId: string, unitId: string): number => {
    const army = getArmy(armyId)!
    return entryPoints(
      { id: 'e', unitId, size: 1, optionIds: ['light-armour'], magicItemIds: [] },
      army, [],
    )
  }

  it('Orcs & Goblins: 3 Orc crew at +2/model = +6 flat (book p.87)', () => {
    // "La dotación del Lanzador de Rocas puede equiparse con Armaduras Ligeras
    // por un coste adicional de +2 puntos por miniatura", and the same line for
    // the Lanzavirotes; each machine has "una dotación compuesta por tres Orcos".
    for (const [id, base] of [
      ['og-rock-lobber-small', 66.5],
      ['og-rock-lobber-large', 96.5],
      ['og-spear-chukka', 46.5],
    ] as const) {
      const { unit, opt } = crewOption('orcs-and-goblins', id)
      expect(unit.pointsPerModel, `${id} base points`).toBe(base)
      expect(opt.flat, `${id} crew armour must be flat`).toBe(true)
      expect(opt.pointsPerModel, `${id} crew armour`).toBe(6)
      expect(opt.description).toBeTruthy()
      expect(opt.descEs).toBeTruthy()
      expect(withOption('orcs-and-goblins', id)).toBe(base + 6)
    }
  })

  it('Dwarfs: 3 Dwarf crew at +2/model = +6 flat on all six machines (book pp.88-89)', () => {
    // Every Dwarf war machine "cuenta con una dotación de tres artilleros Enanos"
    // and offers "armaduras ligeras invirtiendo un coste adicional de +2 puntos
    // por miniatura". The base points are the book's and are unchanged.
    for (const [id, base] of [
      ['dw-cannon', 110],
      ['dw-organ-gun', 65],
      ['dw-flame-cannon', 119],
      ['dw-bolt-thrower', 54],
      ['dw-stone-thrower-small', 74],
      ['dw-stone-thrower-great', 104],
    ] as const) {
      const { unit, opt } = crewOption('dwarfs', id)
      expect(unit.pointsPerModel, `${id} base points`).toBe(base)
      expect(opt.flat, `${id} crew armour must be flat`).toBe(true)
      expect(opt.pointsPerModel, `${id} crew armour`).toBe(6)
      expect(withOption('dwarfs', id)).toBe(base + 6)
    }
  })

  it('Skaven: the Jezzail crew armour is +4 for the whole crew, flat (book p.67)', () => {
    // "La dotación de un Mosquete Jezzail puede equiparse con armaduras ligeras
    // a un coste de +4 puntos por dotación." Not the generic 2-pt infantry light armour.
    const { unit, opt } = crewOption('skaven', 'sk-jezzail')
    expect(unit.pointsPerModel).toBe(30)
    expect(opt.flat).toBe(true)
    expect(opt.pointsPerModel).toBe(4)
    expect(withOption('skaven', 'sk-jezzail')).toBe(34)
  })

  it('machines the book gives no options keep none', () => {
    // O&G p.87-88: the Snotling Pump Wagon and the Doom Diver Catapult have no
    // OPCIONES line at all; Dwarfs p.88: the Gyrocopter is a single pilot.
    for (const [armyId, unitId] of [
      ['orcs-and-goblins', 'og-snotling-pump-wagon'],
      ['orcs-and-goblins', 'og-doom-diver'],
      ['dwarfs', 'dw-gyrocopter'],
    ] as const) {
      const unit = getArmy(armyId)!.units.find((u) => u.id === unitId)!
      expect(unit.options ?? [], `${unitId} should have no options`).toHaveLength(0)
    }
  })

  it('no war machine in these three armies offers extra crew', () => {
    // The books give every machine a FIXED crew — three Orcs / three Dwarfs /
    // two Skaven. The only "tripulantes adicionales" in the O&G book belong to
    // the chariots (OLD-23), which are role 'chariot', not 'warmachine'.
    for (const armyId of ['orcs-and-goblins', 'dwarfs', 'skaven'] as const) {
      for (const u of getArmy(armyId)!.units.filter((x) => x.role === 'warmachine')) {
        for (const o of u.options ?? []) {
          expect(o.addsCrewman, `${u.id}/${o.id}`).toBeUndefined()
          expect(o.id, `${u.id}/${o.id}`).not.toMatch(/crew(man)?$|extra-crew/)
        }
      }
    }
  })
})

describe('OLD-31: the Tiranoc Chariot prices its per-crewman options per crewman', () => {
  // High Elves p.79 (PDF 81), AURIGAS DE TIRANOC. The chariot is "tirado por dos
  // Corceles Élficos y tripulado por dos Elfos" — TWO Aurigas, TWO steeds. Its
  // OPCIONES line prices four upgrades per Auriga ("+1 punto por Auriga" /
  // "+1 punto por miniatura", the subject being "Cualquier Auriga") and the
  // barding per steed ("+4 puntos cada uno"), but the entry is role 'chariot',
  // a SINGLE-MODEL entry to entryPoints (only 'regiment' multiplies by size).
  // Stored per-model these charged ONE crewman / ONE steed's worth: half, or a
  // quarter, of the book's price. They must be flat, already multiplied.
  const chariot = () => getArmy('high-elves')!.units.find((u) => u.id === 'he-tiranoc-chariot')!
  const opt = (id: string) => {
    const o = (chariot().options ?? []).find((x) => x.id === id)
    expect(o, `${id} not found on the Tiranoc Chariot`).toBeDefined()
    return o!
  }
  const withOptions = (...optionIds: string[]): number =>
    entryPoints(
      { id: 'e', unitId: 'he-tiranoc-chariot', size: 1, optionIds, magicItemIds: [] },
      getArmy('high-elves')!, [],
    )

  it('the base chariot is the book\'s 84 points', () => {
    // "AURIGAS DE TIRANOC .... 84 puntos por miniatura"
    expect(chariot().pointsPerModel).toBe(84)
    expect(withOptions()).toBe(84)
  })

  it('shield / heavy armour / lance / longbow are +1 per Auriga x 2 Aurigas = +2 flat', () => {
    // "Cualquier Auriga puede equiparse con un Escudo por un coste adicional de
    // +1, y/o sustituir su Armadura Ligera por una Armadura Pesada por un coste
    // adicional de +1 punto por Auriga. Cualquier Auriga puede equiparse con una
    // Lanza por un coste adicional de +1 punto por miniatura, y sustituir su Arco
    // por un Arco Largo por un coste adicional de +1 punto por miniatura."
    for (const id of ['chariot-shield', 'chariot-heavy-armour', 'chariot-lance', 'chariot-longbow']) {
      const o = opt(id)
      expect(o.flat, `${id} must be flat (per-entry), not per-model`).toBe(true)
      expect(o.pointsPerModel, `${id} = +1 x 2 crew`).toBe(2)
      expect(o.description, `${id} needs the arithmetic + citation`).toBeTruthy()
      expect(o.descEs, `${id} needs a Spanish description`).toBeTruthy()
      expect(withOptions(id), `${id} on a bare chariot`).toBe(86)
    }
    // All four together: 84 + 4 x 2.
    expect(withOptions('chariot-shield', 'chariot-heavy-armour', 'chariot-lance', 'chariot-longbow')).toBe(92)
  })

  it('barding is +4 per steed x 2 steeds = +8 flat, all-or-none', () => {
    // "Los Corceles de los Carruajes pueden equiparse con Barda con un coste
    // adicional de +4 puntos cada uno. Debe equiparse con barda a todos los
    // Corceles, o a ninguno." — so it is never a single steed's +4.
    const o = opt('chariot-barding')
    expect(o.flat).toBe(true)
    expect(o.pointsPerModel).toBe(8)
    expect(withOptions('chariot-barding')).toBe(92)
  })

  it('the per-chariot options keep the book\'s per-chariot price', () => {
    // "cuchillas en las ruedas por un coste adicional de +20 puntos" and
    // "dos Corceles Élficos más [...] +6 puntos los dos corceles" — both are
    // already whole-chariot prices, so they stay exactly as they were.
    expect(opt('scythed-wheels').flat).toBe(true)
    expect(opt('scythed-wheels').pointsPerModel).toBe(20)
    expect(opt('extra-steeds').flat).toBe(true)
    expect(opt('extra-steeds').pointsPerModel).toBe(6)
    expect(withOptions('scythed-wheels')).toBe(104)
    expect(withOptions('extra-steeds')).toBe(90)
  })

  it('no Tiranoc option is left per-model — every one is a whole-chariot charge', () => {
    // A 'chariot' entry never multiplies by size, so a non-flat option here is
    // silently a one-model charge whatever its name claims.
    for (const o of chariot().options ?? []) {
      expect(o.flat, `${o.id} must be flat on a single-model entry`).toBe(true)
    }
    // …and none of them still advertises itself as a per-crew unit price.
    for (const o of chariot().options ?? []) {
      expect(o.name, `${o.id} name`).not.toMatch(/per crew|per steed/i)
    }
  })

  it('the Repeater Bolt Thrower has no crew options to misprice', () => {
    // p.79: "Equipo: La dotación está equipada con arma de mano y Armadura
    // Ligera." — no OPCIONES line at all, so nothing to buy.
    const bt = getArmy('high-elves')!.units.find((u) => u.id === 'he-bolt-thrower')!
    expect(bt.pointsPerModel).toBe(100)
    expect(bt.options ?? []).toHaveLength(0)
  })
})

describe('OLD-32 — High Elves profiles match the book', () => {
  // Source: 1997 Altos Elfos (Spanish army book). Page numbers below are the
  // PRINTED page. Book stat columns M / HA / HP / F / R / H / I / A / L map to
  // M / WS / BS / S / T / W / I / A / Ld, and Movement is converted to inches
  // (12cm → 5"). Every row here is pinned in FULL, not just the column that was
  // wrong, so a future edit to one stat can't quietly drag the others with it.
  const he = () => getArmy('high-elves')!
  const unit = (id: string) => {
    const u = he().units.find((x) => x.id === id)
    expect(u, `${id} not found in the High Elf list`).toBeDefined()
    return u!
  }

  it('the Tiranoc Chariot crew are S3 Aurigas — the whole row (p.79)', () => {
    // "Auriga  12  5  4  3  3  1  7  1  8" (p.79; concordant on p.68 and the
    // p.101 reference table). An Auriga is an ordinary Elf warrior with a
    // chariot: Strength 3, not 4.
    expect(unit('he-tiranoc-chariot').statLine).toEqual({
      M: 5, WS: 5, BS: 4, S: 3, T: 3, W: 1, I: 7, A: 1, Ld: 8,
    })
  })

  it('the Battle Standard Bearer is BS5 — the whole row (p.73)', () => {
    // "Portaestandarte de Batalla  12  5  5  4  3  1  7  2  8" (p.73;
    // confirmed p.101). High Elf characters shoot as well as they fight:
    // BS equals WS.
    expect(unit('he-battle-standard').statLine).toEqual({
      M: 5, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8,
    })
  })

  it('the High Elf Hero is BS6 — the whole row (p.73)', () => {
    // "Héroe  12  6  6  4  4  2  8  3  9" (p.73; confirmed p.101).
    expect(unit('he-hero').statLine).toEqual({
      M: 5, WS: 6, BS: 6, S: 4, T: 4, W: 2, I: 8, A: 3, Ld: 9,
    })
  })

  it('the Paladin is BS5 — the whole row (p.74)', () => {
    // "Paladín  12  5  5  4  3  1  7  2  8" (p.74; confirmed p.101).
    expect(unit('he-paladin').statLine).toEqual({
      M: 5, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8,
    })
  })

  it('the General keeps BS7 — the elf() default must never overwrite it', () => {
    // These entries are built from the local elf() helper, whose default BS is
    // 4 (the rank-and-file Guerrero Elfo, p.62). The BSB / Hero / Paladin rows
    // above were wrong precisely because they never overrode it. The General
    // (p.73: "Comandante  12  7  7  4  4  3  9  4  10") always did — this test
    // guards the one that was already right.
    expect(unit('he-general').statLine!.BS).toBe(7)
    expect(unit('he-general').statLine).toEqual({
      M: 5, WS: 7, BS: 7, S: 4, T: 4, W: 3, I: 9, A: 4, Ld: 10,
    })
  })

  it('no High Elf character is left on the elf() BS-4 default with a higher WS', () => {
    // The generic characters are the ones this issue corrected; the rule the
    // book states is BS = WS for High Elf characters. Special characters are
    // transcribed individually and are out of this check's scope.
    for (const id of ['he-general', 'he-battle-standard', 'he-hero', 'he-paladin']) {
      const s = unit(id).statLine!
      expect(s.BS, `${id}: High Elf characters have BS equal to WS`).toBe(s.WS)
    }
  })

  it('Silver Helm barding is +8 points per model (p.75)', () => {
    // "Cualquier unidad puede equipar sus Corceles con bardas por un coste
    // adicional de +8 puntos por miniatura." (p.75)
    const helms = unit('he-silver-helms')
    const barding = (helms.options ?? []).find((o) => o.id === 'barding')
    expect(barding, 'Silver Helms must offer barding').toBeDefined()
    expect(barding!.flat ?? false).toBe(false)
    expect(barding!.pointsPerModel).toBe(8)
    // 5 Silver Helms at 31 + 8 barding each = 195.
    expect(
      entryPoints(
        { id: 'e', unitId: 'he-silver-helms', size: 5, optionIds: ['barding'], magicItemIds: [] },
        he(), [],
      ),
    ).toBe(195)
  })

  it('White Lions stay at S4 — the p.101 reference table is the outlier', () => {
    // Book erratum: the p.101 summary table prints "Leones Blancos 12 5 4 3 3 1
    // 6 1 8" (S3), but the bestiary (p.67) and the army list (p.76) both print
    // S4. Two to one — the code keeps S4. Recorded in CITATIONS.md so nobody
    // "corrects" it off the reference table later.
    expect(unit('he-white-lions').statLine!.S).toBe(4)
  })
})

// OLD-33 — a chariot's chassis is a display-only ProfileBlock, but `statLine`
// is a Partial<StatLine> and the UI renders "–" for every missing column, so an
// omitted column hides real book data. Eight chassis were short the columns the
// book prints (typically S and I); three of them (Arkhan's chariot, Volkmar's
// War Altar and the Imperial War Wagon) also held T/W the book contradicts.
// Same shape as the Orcs & Goblins chassis test above, whose
// CHARIOT_CHASSIS_STATS = { S: 7, T: 7, W: 3, I: 1 } (printed p.88) is the
// verified reference these rows were checked against.
//
// Two rows print `A: 1D6` in the book (the Undead Chariot and the Chariot of
// Arkhan). `StatLine.A` is typed `number` and still is, so `A` stays absent
// from both statLines — but since OLD-39 the printed dice expression is carried
// alongside it as a book token and rendered in the A column, so the app no
// longer shows "–" where the book prints a roll. Since OLD-43 that token lives
// in `ProfileBlock.statNotes` (any column, not just Attacks); the values are
// pinned in the OLD-43 block at the end of this file.
describe('OLD-33 — chariot chassis profiles match the book', () => {
  const CHASSIS: Array<{
    army: string
    unit: string
    profile: string
    profileEs: string
    page: string
    statLine: Partial<StatLine>
  }> = [
    {
      // Altos Elfos, printed p.79 = PDF 81 (concordant with p.68 and p.101):
      // "Carruaje  -  -  -  7  7  3  1  -  -"
      army: 'high-elves', unit: 'he-tiranoc-chariot',
      profile: 'Chariot', profileEs: 'Carro',
      page: 'Altos Elfos printed p.79',
      statLine: { S: 7, T: 7, W: 3, I: 1 },
    },
    {
      // Paladines del Caos, printed p.44 = PDF 46:
      // "CARRUAJE  –  –  –  7  7  3  1  –  –"
      army: 'chaos', unit: 'ch-gorthor',
      profile: 'Tuskgor Chariot', profileEs: 'Carro de Tuskgors',
      page: 'Paladines del Caos printed p.44',
      statLine: { S: 7, T: 7, W: 3, I: 1 },
    },
    {
      // Reino del Caos, printed p.104 = PDF 106:
      // "Carruaje  -  -  -  7  7  3  1  -  -"
      army: 'chaos', unit: 'ch-chariot',
      profile: 'Chariot', profileEs: 'Carro',
      page: 'Reino del Caos printed p.104',
      statLine: { S: 7, T: 7, W: 3, I: 1 },
    },
    {
      // Reino del Caos, printed p.109 = PDF 111:
      // "Carruaje  -  -  -  7  7  3  1  -  -"
      army: 'chaos', unit: 'ch-beast-chariot',
      profile: 'Chariot', profileEs: 'Carro',
      page: 'Reino del Caos printed p.109',
      statLine: { S: 7, T: 7, W: 3, I: 1 },
    },
    {
      // No Muertos, printed p.84 = PDF 86 (the identical row is reprinted on
      // printed p.68): "Carruaje Esquelético  -  -  -  5  5  3  1  1D6  -".
      // A: 1D6 is unrepresentable — see the block comment above.
      army: 'undead', unit: 'ud-undead-chariot',
      profile: 'Chariot', profileEs: 'Carro',
      page: 'No Muertos printed p.84',
      statLine: { S: 5, T: 5, W: 3, I: 1 },
    },
    {
      // No Muertos, printed p.91 = PDF 93:
      // "Carruaje de Arkhan  -  4  -  6  6  3  -  1D6  -".
      // Was { T: 5, W: 4 } — wrong T and W, not merely short columns.
      // A: 1D6 is unrepresentable — see the block comment above.
      army: 'undead', unit: 'ud-arkhan-the-black',
      profile: 'Chariot of Arkhan', profileEs: 'Carruaje de Arkhan',
      page: 'No Muertos printed p.91',
      statLine: { WS: 4, S: 6, T: 6, W: 3 },
    },
    {
      // Imperio, printed p.69 = PDF 71: "Altar  –  –  –  7  7  3  1  –  –".
      // Was { T: 5, W: 4 } — wrong T and W.
      army: 'empire', unit: 'emp-volkmar',
      profile: 'War Altar (chariot)', profileEs: 'Altar de Guerra (carro)',
      page: 'Imperio printed p.69',
      statLine: { S: 7, T: 7, W: 3, I: 1 },
    },
    {
      // Imperio, rules section printed p.20 = PDF 22: "Torre del Carruaje de
      // Guerra Imperial  -  -  -  7  7  5  1  -  -". The printed p.65 army-list
      // row omits the F column; the p.20 prose settles it ("el Atributo de
      // Fuerza del propio Carro de Guerra Imperial, es decir 7").
      // Was { T: 5, W: 4 } — wrong T and W.
      army: 'empire', unit: 'emp-war-wagon',
      profile: 'Chassis', profileEs: 'Chasis',
      page: 'Imperio printed p.20',
      statLine: { S: 7, T: 7, W: 5, I: 1 },
    },
  ]

  for (const row of CHASSIS) {
    it(`${row.unit} — ${row.profile} (${row.page})`, () => {
      const unit = getArmy(row.army)!.units.find((u) => u.id === row.unit)
      expect(unit, `${row.army}: no unit ${row.unit}`).toBeDefined()
      const chassis = (unit!.profiles ?? []).find((p) => p.name === row.profile)
      expect(chassis, `${row.unit}: no "${row.profile}" profile`).toBeDefined()
      expect(chassis!.statLine).toEqual(row.statLine)
      // Display profiles are bilingual — the Spanish name must survive the fix.
      expect(chassis!.nameEs).toBe(row.profileEs)
    })
  }

  it('none of the eight chassis carries a numeric Attacks value', () => {
    // A is either absent from the book row (the six "- -" rows) or printed as
    // 1D6, which StatLine.A cannot hold (it lives in `statNotes` since OLD-43,
    // OLD-39's Attacks-only field before that). Either way `statLine.A` must stay unset rather
    // than be invented as a number.
    for (const row of CHASSIS) {
      const unit = getArmy(row.army)!.units.find((u) => u.id === row.unit)!
      const chassis = (unit.profiles ?? []).find((p) => p.name === row.profile)!
      expect(chassis.statLine.A, `${row.unit} chassis A`).toBeUndefined()
    }
  })
})

// OLD-34 — Altos Elfos, printed p.79 = PDF 81, closing paragraph of AURIGAS DE
// TIRANOC: "Los personajes pueden montar en un Carruaje, en cuyo caso el
// personaje sustituye a uno de los tripulantes. El valor en puntos del carruaje
// no varía por ello: el personaje debe gastar, por ejemplo, +84 puntos para
// montar en el carruaje básico (ver la página 74)." The permission is printed
// individually under the General, Battle Standard Bearer, Hero and Mage
// (printed pp.73-74) and, conditional on his regiment, under the Paladin
// (printed p.74).
describe('OLD-34 — High Elf characters may ride a Tiranoc Chariot', () => {
  const he = () => getArmy('high-elves')!
  const unit = (id: string) => {
    const u = he().units.find((x) => x.id === id)
    expect(u, `no unit ${id}`).toBeDefined()
    return u!
  }
  const chariotMount = (unitId: string) =>
    (unit(unitId).mounts ?? []).find((m) => m.id === 'mount-tiranoc-chariot')
  const mountOpt = (unitId: string, optionId: string) => {
    const o = (chariotMount(unitId)!.options ?? []).find((x) => x.id === optionId)
    expect(o, `${unitId}: chariot mount has no option ${optionId}`).toBeDefined()
    return o!
  }
  const riding = (unitId: string, ...optionIds: string[]) =>
    entryPoints(
      { id: 'e', unitId, size: 1, optionIds, mountId: 'mount-tiranoc-chariot', magicItemIds: [] },
      he(), [],
    )

  // Every generic character type states the permission in its own entry.
  const RIDERS = ['he-general', 'he-battle-standard', 'he-hero', 'he-mage', 'he-paladin']

  it('all five generic characters offer the chariot, at the book\'s 84 points', () => {
    for (const id of RIDERS) {
      const mount = chariotMount(id)
      expect(mount, `${id} must offer the Tiranoc Chariot mount`).toBeDefined()
      expect(mount!.points, `${id}: chariot mount points`).toBe(84)
      // The standalone entry's price, unchanged: "El valor en puntos del
      // carruaje no varía por ello".
      expect(mount!.points).toBe(unit('he-tiranoc-chariot').pointsPerModel)
      expect(mount!.nameEs, `${id}: chariot mount needs a Spanish name`).toBe('Auriga de Tiranoc')
    }
  })

  it('riding it adds exactly 84 points to the character\'s own cost', () => {
    // The chariot's points are added to the character ("el coste del carruaje
    // deberá sumarse al suyo propio", printed p.73).
    expect(unit('he-general').pointsPerModel).toBe(160)
    expect(riding('he-general')).toBe(160 + 84)
    expect(unit('he-paladin').pointsPerModel).toBe(48)
    expect(riding('he-paladin')).toBe(48 + 84)
  })

  it('the chariot-level options keep their book prices through the mount', () => {
    // p.79: scythed wheels "+20 puntos", two more steeds "+6 puntos los dos
    // corceles", barding "+4 puntos cada uno" all-or-none = 8 for the pair.
    expect(mountOpt('he-general', 'mount-tiranoc-chariot-scythes').pointsPerModel).toBe(20)
    expect(mountOpt('he-general', 'mount-tiranoc-chariot-extra-steeds').pointsPerModel).toBe(6)
    expect(mountOpt('he-general', 'mount-tiranoc-chariot-barding').pointsPerModel).toBe(8)
    expect(riding('he-general', 'mount-tiranoc-chariot-scythes')).toBe(160 + 84 + 20)
    expect(riding('he-general', 'mount-tiranoc-chariot-extra-steeds')).toBe(160 + 84 + 6)
    expect(riding('he-general', 'mount-tiranoc-chariot-barding')).toBe(160 + 84 + 8)
    // Every offered option is bilingual, as the standalone entry's are.
    for (const o of chariotMount('he-general')!.options ?? []) {
      expect(o.description, `${o.id} needs a description`).toBeTruthy()
      expect(o.descEs, `${o.id} needs a Spanish description`).toBeTruthy()
    }
  })

  it('the four crew-kit options are deliberately NOT offered', () => {
    // The book says the character "sustituye a uno de los tripulantes" but
    // never states the resulting crew count, and says nothing about a per-crew
    // basis for the crew kit on a ridden chariot. The standalone entry's
    // shield / heavy armour / lance / longbow are stored as "+1 per Auriga x 2
    // Aurigas" (OLD-31), a basis that no longer holds — so they are omitted
    // rather than repriced on a guess. Only the per-CHARIOT upgrades are here.
    const ids = (chariotMount('he-general')!.options ?? []).map((o) => o.id)
    expect(ids).toEqual([
      'mount-tiranoc-chariot-scythes',
      'mount-tiranoc-chariot-extra-steeds',
      'mount-tiranoc-chariot-barding',
    ])
    for (const kit of ['shield', 'heavy-armour', 'lance', 'longbow']) {
      expect(ids.some((id) => id.includes(kit)), `crew kit "${kit}" must not be offered`).toBe(false)
    }
    // …and no crew flag either, since the ridden chariot's crew is unstated.
    expect(chariotMount('he-general')!.baseCrew).toBeUndefined()
    for (const o of chariotMount('he-general')!.options ?? []) {
      expect(o.perCrewman, `${o.id} perCrewman`).toBeFalsy()
      expect(o.addsCrewman, `${o.id} addsCrewman`).toBeFalsy()
    }
  })

  it('a ridden chariot counts against CHARACTERS, a fielded one against war machines', () => {
    // Printed p.69 = PDF 71: "Si un personaje monta en un Carruaje de Guerra su
    // valor en puntos debe sumarse al del personaje, y por tanto se
    // contabilizará contra la proporción de puntos que pueden invertirse en
    // personajes." Printed p.71 = PDF 73 (ORGANIZACIÓN DEL EJÉRCITO): "Este
    // límite de puntos no incluye el coste de un carruaje montado por un
    // personaje, que debe adquirirse con los puntos de Personajes."
    const army = he()
    const entries = [
      // General on a chariot: 160 + 84, all of it character points.
      { id: '1', unitId: 'he-general', size: 1, optionIds: [], mountId: 'mount-tiranoc-chariot', magicItemIds: [], isGeneral: true },
      // The same chariot fielded on its own stays a chariot: 84 war-machine points.
      { id: '2', unitId: 'he-tiranoc-chariot', size: 1, optionIds: [], magicItemIds: [] },
    ]
    const byRole = pointsByRole(entries, army)
    expect(byRole.character).toBe(244)
    expect(byRole.chariot).toBe(84)
    expect(byRole.warmachine).toBe(0)

    const roster: Roster = {
      id: 'r', name: 'cap check', armyId: 'high-elves', pointsLimit: 1000, entries,
    }
    const caps = summarize(roster, army).caps
    expect(caps.characters.points).toBe(244)
    // War machines + chariots share one cap: only the standalone chariot is in it.
    expect(caps.warMachines.points).toBe(84)
  })

  it('the mount prints the same chassis and steeds as the standalone entry', () => {
    const standalone = unit('he-tiranoc-chariot').profiles ?? []
    for (const id of RIDERS) {
      expect(chariotMount(id)!.profiles, `${id}: chariot mount profiles`).toEqual(standalone)
    }
    const chassis = standalone.find((p) => p.name === 'Chariot')!
    // OLD-33's corrected chassis, printed p.79 — reused, never retyped.
    expect(chassis.statLine).toEqual({ S: 7, T: 7, W: 3, I: 1 })
  })

  it('the updated rule lines are bilingual and inherit no glossary entry', () => {
    const GENERIC = 'May ride an Elven Steed (+3 pts), a monster, or a Tiranoc Chariot (+84 pts), replacing one of its Aurigas'
    const PALADIN = 'If part of a Tiranoc Chariot regiment, he rides a chariot (+84 pts), replacing one of its Aurigas'
    for (const id of ['he-general', 'he-battle-standard', 'he-hero', 'he-mage']) {
      expect(unit(id).specialRules, `${id} rule line`).toContain(GENERIC)
    }
    expect(unit('he-paladin').specialRules).toContain(PALADIN)
    // The stale unpriced prose is gone from the army entirely.
    for (const u of he().units) {
      expect(u.specialRules ?? []).not.toContain('May ride an Elven Steed (+3 pts), a monster, or a chariot')
    }
    for (const tag of [GENERIC, PALADIN]) {
      expect(RULE_PHRASE_ES[tag], `missing ES translation for "${tag}"`).toBeTruthy()
      // findRule matches by substring, first match wins — neither tag may pick
      // up an unrelated ⓘ glossary entry (the old prose matched none either).
      expect(findRule(tag), `"${tag}" must not inherit a glossary entry`).toBeUndefined()
    }
  })
})

// OLD-37 — a wizard-level option must carry the profile the book prints for that
// level, not just its points and item slots: the books give every level its own
// row (S / W / I / A / Ld all move). Each expectation below is the printed row,
// verbatim, resolved through `effectiveStatLine` exactly as EntryRow renders it.
// Movement: the Spanish books print centimetres and the data stores inches
// (8→3, 10→4, 12→5); the four ENGLISH books (Bretonnia, Lizardmen, Dogs of War)
// already print inches.
describe('OLD-37 — wizard levels carry their own profile', () => {
  type Rows = { l1: StatLine; l2: StatLine; l3?: StatLine; l4?: StatLine }
  const row = (M: number, WS: number, BS: number, S: number, T: number, W: number, I: number, A: number, Ld: number): StatLine =>
    ({ M, WS, BS, S, T, W, I, A, Ld })

  const CASES: { armyId: string; unitId: string; page: string; rows: Rows }[] = [
    {
      // Imperio printed p.58: Hechicero / Paladín Hechicero / Maestro Hechicero /
      // Gran Hechicero. M 10cm → 4".
      armyId: 'empire', unitId: 'emp-wizard', page: 'Imperio p.58',
      rows: {
        l1: row(4, 3, 3, 3, 4, 1, 4, 1, 7),
        l2: row(4, 3, 3, 4, 4, 2, 4, 1, 7),
        l3: row(4, 3, 3, 4, 4, 3, 5, 2, 7),
        l4: row(4, 3, 3, 4, 4, 4, 6, 3, 8),
      },
    },
    {
      // Bretonnia printed p.61 (English): Wizard / Wizard Champion / Master
      // Wizard / Wizard Lord. M already in inches.
      armyId: 'bretonnia', unitId: 'br-wizard', page: 'Bretonnia p.61',
      rows: {
        l1: row(4, 3, 3, 3, 4, 1, 4, 1, 7),
        l2: row(4, 3, 3, 4, 4, 2, 4, 1, 7),
        l3: row(4, 3, 3, 4, 4, 3, 5, 2, 7),
        l4: row(4, 3, 3, 4, 4, 4, 6, 3, 8),
      },
    },
    {
      // Dogs of War / Mercenaries printed p.29 (English): Hireling Wizards.
      armyId: 'dogs-of-war', unitId: 'dow-wizard', page: 'Mercenaries p.29',
      rows: {
        l1: row(4, 3, 3, 3, 4, 1, 4, 1, 7),
        l2: row(4, 3, 3, 4, 4, 2, 4, 1, 7),
        l3: row(4, 3, 3, 4, 4, 3, 5, 2, 7),
        l4: row(4, 3, 3, 4, 4, 4, 6, 3, 8),
      },
    },
    {
      // Altos Elfos printed p.74: Mago / Paladín Mago / Mago Maestro / Gran Mago.
      // M 12cm → 5".
      armyId: 'high-elves', unitId: 'he-mage', page: 'Altos Elfos p.74',
      rows: {
        l1: row(5, 4, 4, 3, 4, 1, 7, 1, 8),
        l2: row(5, 4, 4, 4, 4, 2, 7, 1, 8),
        l3: row(5, 4, 4, 4, 4, 3, 8, 2, 8),
        l4: row(5, 4, 4, 4, 4, 4, 9, 3, 9),
      },
    },
    {
      // Elfos Oscuros printed p.50: Hechicero / Paladín / Maestro / Gran
      // Hechicero — the same four rows as the High Elf Mage. M 12cm → 5".
      armyId: 'dark-elves', unitId: 'de-sorceress', page: 'Elfos Oscuros p.50',
      rows: {
        l1: row(5, 4, 4, 3, 4, 1, 7, 1, 8),
        l2: row(5, 4, 4, 4, 4, 2, 7, 1, 8),
        l3: row(5, 4, 4, 4, 4, 3, 8, 2, 8),
        l4: row(5, 4, 4, 4, 4, 4, 9, 3, 9),
      },
    },
    {
      // Skaven printed p.62: Brujo Ingeniero / Paladín Brujo / Maestro de Brujos.
      // No level-4 option — the Vidente Gris is its own always-L4 entry. M 12cm → 5".
      armyId: 'skaven', unitId: 'sk-warlock-engineer', page: 'Skaven p.62',
      rows: {
        l1: row(5, 3, 3, 3, 4, 1, 5, 1, 5),
        l2: row(5, 3, 3, 4, 4, 2, 5, 1, 6),
        l3: row(5, 3, 3, 4, 4, 3, 6, 2, 7),
      },
    },
    {
      // Enanos del Caos printed p.57: Brujo / Paladín Brujo / Maestro de Brujos /
      // Gran Brujo. M 8cm → 3".
      armyId: 'chaos-dwarfs', unitId: 'cd-sorcerer', page: 'Enanos del Caos p.57',
      rows: {
        l1: row(3, 4, 3, 3, 5, 1, 3, 1, 9),
        l2: row(3, 4, 3, 4, 5, 2, 3, 1, 9),
        l3: row(3, 4, 3, 4, 5, 3, 4, 2, 9),
        l4: row(3, 4, 3, 4, 5, 4, 5, 3, 10),
      },
    },
    {
      // Reino del Caos printed p.101: Hechicero / Paladín / Maestro / Gran
      // Hechicero. M 10cm → 4".
      armyId: 'chaos', unitId: 'ch-sorcerer', page: 'Reino del Caos p.101',
      rows: {
        l1: row(4, 6, 6, 4, 5, 1, 7, 2, 9),
        l2: row(4, 6, 6, 5, 5, 2, 7, 2, 9),
        l3: row(4, 6, 6, 5, 5, 3, 8, 3, 9),
        l4: row(4, 6, 6, 5, 5, 4, 9, 4, 10),
      },
    },
    {
      // Reino del Caos printed p.107: Shaman / Paladín / Maestro / Gran Shaman.
      // M 10cm → 4".
      armyId: 'chaos', unitId: 'ch-beast-shaman', page: 'Reino del Caos p.107',
      rows: {
        l1: row(4, 4, 3, 3, 5, 2, 4, 1, 7),
        l2: row(4, 4, 3, 4, 5, 3, 4, 1, 7),
        l3: row(4, 4, 3, 4, 5, 4, 5, 2, 7),
        l4: row(4, 4, 3, 4, 5, 5, 6, 3, 8),
      },
    },
    {
      // No Muertos printed p.80 (army list) — Nigromante / Paladín / Maestro. A
      // non-general Necromancer caps at Level 3, so no l4 option here. M 10cm → 4".
      armyId: 'undead', unitId: 'ud-necromancer', page: 'No Muertos p.80',
      rows: {
        l1: row(4, 4, 4, 4, 3, 1, 3, 2, 8),
        l2: row(4, 5, 5, 4, 3, 2, 4, 3, 9),
        l3: row(4, 6, 6, 5, 4, 3, 5, 4, 9),
      },
    },
    {
      // Hombres Lagarto printed p.73 (English): Mage-Priest & Palanquin /
      // Champion / Master / Mage-Lord. M already in inches.
      armyId: 'lizardmen', unitId: 'lz-slann', page: 'Lizardmen p.73',
      rows: {
        l1: row(4, 3, 2, 4, 4, 3, 2, 3, 8),
        l2: row(4, 4, 3, 6, 4, 4, 3, 4, 8),
        l3: row(4, 5, 4, 6, 5, 6, 5, 6, 9),
        l4: row(4, 6, 5, 6, 5, 8, 6, 8, 10),
      },
    },
    {
      // OLD-41 — Elfos Silvanos, ARMY LIST printed p.65. Mago / Paladín Mago /
      // Maestro de Magos / Gran Mago, M 12cm → 5". The l3 row is identical to l2
      // on purpose; see the contradiction test below.
      armyId: 'wood-elves', unitId: 'we-mage', page: 'Elfos Silvanos p.65',
      rows: {
        l1: row(5, 4, 4, 3, 4, 1, 7, 1, 8),
        l2: row(5, 4, 4, 4, 4, 2, 7, 1, 8),
        l3: row(5, 4, 4, 4, 4, 2, 7, 1, 8),
        l4: row(5, 4, 4, 4, 4, 4, 9, 3, 9),
      },
    },
  ]

  for (const { armyId, unitId, page, rows } of CASES) {
    it(`${armyId}/${unitId} resolves each level to its own row (${page})`, () => {
      const unit = getArmy(armyId)!.units.find((u) => u.id === unitId)!
      expect(unit, `${unitId} must exist`).toBeDefined()
      expect(effectiveStatLine(unit, []), `${unitId} level 1 (base)`).toEqual(rows.l1)
      const levels: [string, StatLine | undefined][] = [
        ['wizard-l2', rows.l2], ['wizard-l3', rows.l3], ['wizard-l4', rows.l4],
      ]
      for (const [optionId, expected] of levels) {
        const offered = (unit.options ?? []).some((o) => o.id === optionId)
        if (!expected) {
          expect(offered, `${unitId} must not offer ${optionId}`).toBe(false)
          continue
        }
        expect(offered, `${unitId} must offer ${optionId}`).toBe(true)
        expect(effectiveStatLine(unit, [optionId]), `${unitId} ${optionId}`).toEqual(expected)
      }
    })
  }

  // The Undead General is bought as a Great Necromancer already, and the single
  // level option it carries must resolve to the very same Gran Nigromante row
  // (bestiary p.57: 10 7 7 5 4 4 6 5 10; M 10cm → 4").
  it('undead/ud-general-great-necromancer stays on the Gran Nigromante row at level 4 (No Muertos p.57)', () => {
    const general = getArmy('undead')!.units.find((u) => u.id === 'ud-general-great-necromancer')!
    const greatNecromancer = row(4, 7, 7, 5, 4, 4, 6, 5, 10)
    expect(effectiveStatLine(general, []), 'base').toEqual(greatNecromancer)
    expect(effectiveStatLine(general, ['wizard-l4']), 'wizard-l4').toEqual(greatNecromancer)
  })

  // OLD-41 — the one case where the book disagrees with itself. Both pages are
  // legible at 400 dpi, so this is the book, not the scan: the bestiary (printed
  // p.42) gives the Maestro de Magos 12 4 4 4 4 3 8 2 8, while the army list
  // (printed p.65) repeats the Paladín Mago row above it, 12 4 4 4 4 2 7 1 8.
  // The owner ruled for the army list. This test exists so that "fixing" the
  // flat L2→L3 step back into a rising progression fails loudly instead of
  // quietly reinstating the rejected reading.
  it('wood-elves/we-mage keeps the army-list row at level 3, not the bestiary one', () => {
    const mage = getArmy('wood-elves')!.units.find((u) => u.id === 'we-mage')!
    const armyList = row(5, 4, 4, 4, 4, 2, 7, 1, 8)
    const bestiary = row(5, 4, 4, 4, 4, 3, 8, 2, 8)
    expect(effectiveStatLine(mage, ['wizard-l3'])).toEqual(armyList)
    expect(effectiveStatLine(mage, ['wizard-l3'])).not.toEqual(bestiary)
    // Level 3 buys points and a magic-item slot, and nothing else.
    expect(effectiveStatLine(mage, ['wizard-l3'])).toEqual(effectiveStatLine(mage, ['wizard-l2']))
  })

  // OLD-41 — Halflings stay OUT of the table above, and must stay out. The only
  // printed wizard table (Hungry Horde, PDF page 8 = printed folio 10) loses its
  // Ld column off the right edge of a 76 ppi scan, and the whole right margin of
  // that document is cropped the same way. A plausible Ld would pass every other
  // test in this file, so the absence is pinned here instead.
  it('halflings/hf-wizard has no per-level profile — the book scan cuts the Ld column', () => {
    const wizard = getArmy('halflings')!.units.find((u) => u.id === 'hf-wizard')!
    const levels = (wizard.options ?? []).filter((o) => o.id.startsWith('wizard-l'))
    expect(levels.length, 'Halflings are restricted to levels 1 and 2').toBe(1)
    for (const level of levels) {
      expect(level.statLine, `${level.id} must not invent a profile`).toBeUndefined()
    }
  })
})

// OLD-36 — five gaps between the printed High Elf army list (1997 Altos Elfos,
// Spanish) and the data here. Page numbers in the comments are the PRINTED page
// (PDF = printed + 2). Book stat columns M / HA / HP / F / R / H / I / A / L map
// to M / WS / BS / S / T / W / I / A / Ld and Movement is converted from
// centimetres (10→4", 15→6", 20→8", 22→9"). Every statline is pinned in FULL so
// a later edit to one column cannot quietly drag the others with it.
describe('OLD-36 — High Elves army-list gaps', () => {
  const he = () => getArmy('high-elves')!
  const unit = (id: string) => {
    const u = he().units.find((x) => x.id === id)
    expect(u, `no unit ${id} in the High Elf list`).toBeDefined()
    return u!
  }
  // Every generic character whose mount list is PRINCE_MOUNTS ("un monstruo
  // elegido en la sección de Monstruos de esta lista", printed pp.73-74).
  const MONSTER_RIDERS = ['he-general', 'he-battle-standard', 'he-hero', 'he-mage']

  // --- 1. Ellyrian Reavers may buy shields (printed p.76) -------------------
  it('Ellyrian Reavers offer shields at +2 points per model (p.76)', () => {
    // "Opciones: Cualquier unidad puede equiparse con Escudos por un coste
    // adicional de +2 puntos por miniatura. Cualquier unidad puede equiparse con
    // Arcos por un coste adicional de +4 puntos por miniatura, y/o con Lanzas
    // por un coste adicional de +2 puntos por miniatura." (printed p.76)
    const reavers = unit('he-ellyrian-reavers')
    const shield = (reavers.options ?? []).find((o) => o.id === 'shield')
    expect(shield, 'Ellyrian Reavers must offer shields').toBeDefined()
    expect(shield!.pointsPerModel).toBe(2)
    expect(shield!.flat ?? false).toBe(false)
    // The two options the entry already had are untouched, at the book's rates.
    expect((reavers.options ?? []).find((o) => o.id === 'bows')!.pointsPerModel).toBe(4)
    expect((reavers.options ?? []).find((o) => o.id === 'cav-lance')!.pointsPerModel).toBe(2)
    // 5 Reavers at 25 + 2 shield each = 135; with bows and lances too: 5 × 33 = 165.
    expect(
      entryPoints({ id: 'e', unitId: 'he-ellyrian-reavers', size: 5, optionIds: ['shield'], magicItemIds: [] }, he(), []),
    ).toBe(135)
    expect(
      entryPoints(
        { id: 'e', unitId: 'he-ellyrian-reavers', size: 5, optionIds: ['shield', 'bows', 'cav-lance'], magicItemIds: [] },
        he(), [],
      ),
    ).toBe(165)
  })

  // --- 2. Basilisk and Chimera are legal character mounts (p.80 via p.73) ---
  const NEW_MOUNTS: Array<{ id: string; nameEs: string; points: number; stats: StatLine }> = [
    // "Basilisco … 150 puntos / Basilisco 10 3 0 4 4 2 4 3 6" (printed p.80).
    { id: 'mount-basilisk', nameEs: 'Basilisco', points: 150, stats: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 } },
    // "Quimera … 250 puntos / Quimera 15 4 0 7 6 6 4 6 8" (printed p.80).
    { id: 'mount-chimera', nameEs: 'Quimera', points: 250, stats: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 } },
  ]

  for (const m of NEW_MOUNTS) {
    it(`every generic character may ride the ${m.nameEs} at ${m.points} points (p.80)`, () => {
      for (const id of MONSTER_RIDERS) {
        const mount = (unit(id).mounts ?? []).find((x) => x.id === m.id)
        expect(mount, `${id} must offer ${m.id}`).toBeDefined()
        expect(mount!.points, `${id}: ${m.id} points`).toBe(m.points)
        expect(mount!.nameEs, `${id}: ${m.id} Spanish name`).toBe(m.nameEs)
        expect(mount!.statLine, `${id}: ${m.id} statline`).toEqual(m.stats)
      }
      // Riding it puts the monster's points on the character's entry.
      expect(
        entryPoints({ id: 'e', unitId: 'he-hero', size: 1, optionIds: [], mountId: m.id, magicItemIds: [] }, he(), []),
      ).toBe(104 + m.points)
    })
  }

  it('the monster mount list covers the whole printed MONSTRUOS section (p.80)', () => {
    // Printed p.80 lists exactly eleven monsters; a character may ride "un
    // monstruo elegido en la sección de Monstruos de esta lista" (p.73), so all
    // eleven must be offered — plus the Elven Steed (+3) and the Tiranoc
    // Chariot (+84), which are not monsters.
    const ids = (unit('he-general').mounts ?? []).map((m) => m.id).sort()
    expect(ids).toEqual([
      'mount-basilisk', 'mount-chimera', 'mount-dragon', 'mount-elven-steed',
      'mount-emperor-dragon', 'mount-great-dragon', 'mount-great-eagle', 'mount-griffon',
      'mount-hippogriff', 'mount-manticore', 'mount-pegasus', 'mount-tiranoc-chariot',
      'mount-unicorn',
    ])
  })

  // --- 3. Pegasus and Unicorn are monster UNITS too (printed p.80) ----------
  const NEW_MONSTERS: Array<{ id: string; nameEs: string; points: number; stats: StatLine }> = [
    // "Pegaso … 50 puntos / Pegaso 20 3 0 4 4 3 4 2 3" (printed p.80; 20cm → 8").
    { id: 'he-pegasus', nameEs: 'Pegaso', points: 50, stats: { M: 8, WS: 3, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 3 } },
    // "Unicornio … 90 puntos / Unicornio 22 5 0 4 4 3 4 2 9" (printed p.80; 22cm → 9").
    { id: 'he-unicorn', nameEs: 'Unicornio', points: 90, stats: { M: 9, WS: 5, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 9 } },
  ]

  for (const m of NEW_MONSTERS) {
    it(`the ${m.nameEs} can be fielded on its own — ${m.points} points, role monster (p.80)`, () => {
      const u = unit(m.id)
      expect(u.role).toBe('monster')
      expect(u.pointsPerModel).toBe(m.points)
      expect(u.nameEs).toBe(m.nameEs)
      expect(u.statLine).toEqual(m.stats)
      expect(u.isCharacter ?? false).toBe(false)
      // Fielded alone it is a monster, so it lands in the 0-25% monster cap.
      const entry = { id: '1', unitId: m.id, size: 1, optionIds: [], magicItemIds: [] }
      expect(entryPoints(entry, he(), [])).toBe(m.points)
      expect(pointsByRole([entry], he()).monster).toBe(m.points)
    })
  }

  it('each monster that is also a mount prints the same row both ways (p.80)', () => {
    // The p.80 table is the single source for both, so the mount option and the
    // standalone unit must never drift apart.
    const PAIRS: Array<[string, string]> = [
      ['he-basilisk', 'mount-basilisk'],
      ['he-chimera', 'mount-chimera'],
      ['he-pegasus', 'mount-pegasus'],
      ['he-unicorn', 'mount-unicorn'],
      ['he-great-eagle', 'mount-great-eagle'],
      ['he-griffon', 'mount-griffon'],
      ['he-hippogriff', 'mount-hippogriff'],
      ['he-manticore', 'mount-manticore'],
      ['he-dragon', 'mount-dragon'],
      ['he-great-dragon', 'mount-great-dragon'],
      ['he-emperor-dragon', 'mount-emperor-dragon'],
    ]
    for (const [unitId, mountId] of PAIRS) {
      const mount = (unit('he-general').mounts ?? []).find((m) => m.id === mountId)!
      expect(mount.statLine, `${mountId} vs ${unitId}: statline`).toEqual(unit(unitId).statLine)
      expect(mount.points, `${mountId} vs ${unitId}: points`).toBe(unit(unitId).pointsPerModel)
    }
  })

  // --- 4. The Repeater Bolt Thrower's own row (printed p.79) ----------------
  it('the Repeater Bolt Thrower carries the machine profile T7 W3 (p.79)', () => {
    // "Lanzavirotes de Repetición  -  -  -  -  7  3  -  -  -" (printed p.79),
    // read against the "Dotación 12 4 4 3 3 1 6 1 8" row directly above it: the
    // 7 is under R (Toughness) and the 3 under H (Wounds); the F column is a
    // dash, so the machine has NO Strength. Concordant with printed p.56
    // ("MOVIMIENTO / RESISTENCIA / HERIDAS — Como su Dotación / 7 / 3").
    const bt = unit('he-bolt-thrower')
    expect(bt.profiles, 'the bolt thrower needs a machine profile').toBeDefined()
    expect(bt.profiles!).toHaveLength(1)
    const machine = bt.profiles![0]
    expect(machine.statLine).toEqual({ T: 7, W: 3 })
    expect(machine.statLine.S, 'the machine row prints a dash under F').toBeUndefined()
    expect(machine.nameEs, 'the machine profile needs a Spanish name').toBeTruthy()
    // The unit's own statLine stays the crew row ("Dotación", p.79).
    expect(bt.statLine).toEqual({ M: 5, WS: 4, BS: 4, S: 3, T: 3, W: 1, I: 6, A: 1, Ld: 8 })
  })

  // --- 5. The Shadow Warrior ratio cap (printed p.78) -----------------------
  // "El ejército Alto Elfo puede incluir tantos regimientos de Guerreros
  // Sombríos como regimientos de Lanceros y Arqueros incluya el ejército. Sin
  // embargo, esta restricción puede ignorarse cuando los Altos Elfos deban
  // enfrentarse a un ejército de Elfos Oscuros […]" (printed p.78).
  // The exception depends on the OPPOSING army, which this app does not model:
  // the ratio is enforced as a warning and the exception is carried by the
  // unit's bilingual rule line and its ⓘ glossary entry.
  const shadowRoster = (shadowRegiments: number, lancers: number, archers: number): Roster => ({
    id: 'r', name: 's', armyId: 'high-elves', pointsLimit: 3000,
    entries: [
      { id: 'g', unitId: 'he-general', size: 1, optionIds: [], magicItemIds: [], isGeneral: true },
      ...Array.from({ length: shadowRegiments }, (_, i) => ({
        id: `sw${i}`, unitId: 'he-shadow-warriors', size: 5, optionIds: [], magicItemIds: [],
      })),
      ...Array.from({ length: lancers }, (_, i) => ({
        id: `sp${i}`, unitId: 'he-spearmen', size: 10, optionIds: [], magicItemIds: [],
      })),
      ...Array.from({ length: archers }, (_, i) => ({
        id: `ar${i}`, unitId: 'he-archers', size: 10, optionIds: [], magicItemIds: [],
      })),
    ],
  })
  const ratioViolations = (r: Roster) =>
    validateRoster(r, he()).filter((v) => v.rule === 'unit-ratio-max' && /Shadow Warrior/.test(v.message))

  it('declares the Shadow Warrior cap against Lancer + Archer regiments only (p.78)', () => {
    const cap = (he().selectionRules?.ratioCaps ?? []).find((c) => c.unitId === 'he-shadow-warriors')
    expect(cap, 'the Shadow Warrior ratio cap must be declared').toBeDefined()
    // "Lanceros y Arqueros" — the Sea Guard appears in the bolt thrower's limit
    // (p.79), not in this one.
    expect(cap!.perUnit?.ids.slice().sort()).toEqual(['he-archers', 'he-spearmen'])
    expect(cap!.perUnit?.multiplier ?? 1).toBe(1)
    expect(cap!.perUnit?.minSize, 'the book sets no minimum regiment size here').toBeUndefined()
    expect(cap!.floor, 'the book grants no free minimum here').toBeUndefined()
    expect(cap!.absoluteMax).toBeUndefined()
    expect(cap!.labelEs).toBe('Regimientos de Guerreros Sombríos')
  })

  it('allows one Shadow Warrior regiment per Lancer/Archer regiment and warns past it', () => {
    expect(ratioViolations(shadowRoster(2, 1, 1)), '2 shadow vs 1+1').toEqual([])
    expect(ratioViolations(shadowRoster(3, 2, 1)), '3 shadow vs 2+1').toEqual([])
    const over = ratioViolations(shadowRoster(3, 1, 1))
    expect(over, '3 shadow vs 1+1 must be flagged').toHaveLength(1)
    expect(over[0].severity).toBe('warning')
    expect(over[0].message).toContain('only 2 allowed')
    // With no Lancers or Archers at all, no Shadow Warriors are allowed.
    expect(ratioViolations(shadowRoster(1, 0, 0)), '1 shadow vs nothing').toHaveLength(1)
  })

  it('states the Dark Elf exception the engine cannot model, in both languages', () => {
    const tag = 'Shadow Warrior regiments limited to the number of Lancer and Archer regiments (ignored against Dark Elves)'
    expect(unit('he-shadow-warriors').specialRules ?? []).toContain(tag)
    expect(RULE_PHRASE_ES[tag], `missing ES translation for "${tag}"`).toBeTruthy()
    expect(RULE_PHRASE_ES[tag]).toContain('Elfos Oscuros')
    // ⓘ glossary: findRule matches by substring, first match wins, and 'lance'
    // is a substring of "Lancer" — without its own entry ahead of the generic
    // weapon rules this tag would open the cavalry-lance article.
    const rule = findRule(tag)
    expect(rule?.id, 'the tag must resolve to its own glossary entry').toBe('shadow-warrior-ratio')
    expect(rule!.en).toContain('Dark Elf')
    expect(rule!.es).toContain('Elfos Oscuros')
  })
})

describe('Empire — sample legal list validates cleanly', () => {
  it('a balanced 1000pt list produces no violations', () => {
    const empire = getArmy('empire')!
    const roster: Roster = {
      id: 'r',
      name: 'Sample',
      armyId: 'empire',
      pointsLimit: 1000,
      entries: [
        { id: '1', unitId: 'emp-general', size: 1, optionIds: [], magicItemIds: ['mi-sword-of-strength'], isGeneral: true },
        { id: '2', unitId: 'emp-halberdiers', size: 20, optionIds: ['shield'], magicItemIds: [] },
        { id: '3', unitId: 'emp-handgunners', size: 10, optionIds: [], magicItemIds: [] },
        { id: '4', unitId: 'emp-white-wolf-knights', size: 5, optionIds: [], magicItemIds: [] },
      ],
    }
    const total = roster.entries.reduce((s, e) => s + entryPoints(e, empire, []), 0)
    expect(total).toBeLessThanOrEqual(1000)
    expect(validateRoster(roster, empire)).toEqual([])
  })
})

// OLD-35 — the standalone O&G chariots price crew shields and short bows "por
// tripulante" (book p.88), so they carry the same `baseCrew`/`perCrewman`/
// `addsCrewman` flags as their character-mount twins. Raw rates are unchanged
// (asserted in the OLD-23 block above); this pins the flags that make those
// rates scale with the crew bought.
describe('Orcs & Goblins standalone chariots — per-crewman flags (OLD-35)', () => {
  const orcs = getArmy('orcs-and-goblins')!
  const byId = (id: string) => orcs.units.find((u) => u.id === id)!
  const opt = (unitId: string, optionId: string) =>
    (byId(unitId).options ?? []).find((o) => o.id === optionId)!

  const cases = [
    { unitId: 'og-orc-boar-chariot', prefix: 'og-orc-chariot' },
    { unitId: 'og-goblin-wolf-chariot', prefix: 'og-goblin-chariot' },
  ]

  for (const c of cases) {
    it(`${c.unitId}: baseCrew 2, crew kit perCrewman, extra crewmen addsCrewman`, () => {
      expect(byId(c.unitId).baseCrew).toBe(2)
      expect(opt(c.unitId, `${c.prefix}-shields`).perCrewman).toBe(true)
      expect(opt(c.unitId, `${c.prefix}-bows`).perCrewman).toBe(true)
      expect(opt(c.unitId, `${c.prefix}-crew3`).addsCrewman).toBe(true)
      expect(opt(c.unitId, `${c.prefix}-crew4`).addsCrewman).toBe(true)
      // Scythed wheels are priced "por carruaje" — flat, not per crewman.
      expect(opt(c.unitId, `${c.prefix}-scythes`).perCrewman).toBeUndefined()
      expect(opt(c.unitId, `${c.prefix}-scythes`).flat).toBe(true)
    })
  }

  it('the 3rd Giant Wolf stays a flat +4 (the book gives no per-anything qualifier)', () => {
    const wolf3 = opt('og-goblin-wolf-chariot', 'og-goblin-chariot-wolf3')
    expect(wolf3.flat).toBe(true)
    expect(wolf3.perCrewman).toBeUndefined()
    expect(wolf3.addsCrewman).toBeUndefined()
  })
})

// OLD-39, generalised by OLD-43 — a book may print a non-numeric token in ANY
// of the nine characteristic columns: a dice expression ("5D6", "1D6"), a range
// ("2-10", the artillery dice) or a word ("Especial"/"Sp"). `StatLine` is all
// `number` and stays that way (it runs through the whole rules engine, and none
// of these tokens affects points or validation), so the printed token rides in
// the display-only `statNotes`, which every renderer shows INSTEAD of the
// numeric value. The noted column is therefore ABSENT from `statLine` rather
// than carrying an invented number beside its note.
//
// This block pins the three chariot chassis (OLD-39's original scope); the
// OLD-43 block below pins the unit and mount rows, and the sweep that forbids
// an unpinned note lives there and covers all three houses.
const CHASSIS_DICE_ATTACKS: Array<{
  army: string
  unit: string
  profile: string
  profileEs: string
  page: string
  attacksToken: string
}> = [
    {
      // No Muertos, printed p.84 = PDF 86 (the identical row is reprinted on
      // printed p.68): "Carruaje Esquelético  -  -  -  5  5  3  1  1D6  -".
      army: 'undead', unit: 'ud-undead-chariot',
      profile: 'Chariot', profileEs: 'Carro',
      page: 'No Muertos printed p.84', attacksToken: '1D6',
    },
    {
      // No Muertos, printed p.91 = PDF 93:
      // "Carruaje de Arkhan  -  4  -  6  6  3  -  1D6  -".
      army: 'undead', unit: 'ud-arkhan-the-black',
      profile: 'Chariot of Arkhan', profileEs: 'Carruaje de Arkhan',
      page: 'No Muertos printed p.91', attacksToken: '1D6',
    },
    {
      // Elfos Oscuros, printed p.57 = PDF 59:
      // "Carruaje Negro  -  -  -  7  7  3  -  1D6+2  -".
      army: 'dark-elves', unit: 'de-witch-king',
      profile: 'Black Chariot', profileEs: 'Carruaje Negro',
      page: 'Elfos Oscuros printed p.57', attacksToken: '1D6+2',
    },
]

describe('OLD-39 — chariot chassis print the book\'s dice Attacks', () => {
  for (const row of CHASSIS_DICE_ATTACKS) {
    it(`${row.unit} — ${row.profile} prints A ${row.attacksToken} (${row.page})`, () => {
      const unit = getArmy(row.army)!.units.find((u) => u.id === row.unit)
      expect(unit, `${row.army}: no unit ${row.unit}`).toBeDefined()
      const chassis = (unit!.profiles ?? []).find((p) => p.name === row.profile)
      expect(chassis, `${row.unit}: no "${row.profile}" profile`).toBeDefined()
      expect(chassis!.statNotes?.A).toBe(row.attacksToken)
      // The note REPLACES the numeric A — it must never be invented alongside it.
      expect(chassis!.statLine.A, `${row.unit} chassis A`).toBeUndefined()
      // Display profiles are bilingual.
      expect(chassis!.nameEs).toBe(row.profileEs)
    })
  }

  // The Witch King had no `profiles` array at all, so the chariot he always
  // rides and its draught team were invisible. Elfos Oscuros printed p.57:
  //   "Carruaje Negro  -  -  -  7  7  3  -  1D6+2  -"
  //   "Gélido          20  3  0  4  4  1  4  2     3"   (M 20cm → 8")
  it('de-witch-king carries the Black Chariot and its 2 Cold Ones (printed p.57)', () => {
    const wk = getArmy('dark-elves')!.units.find((u) => u.id === 'de-witch-king')!
    expect(wk.profiles?.map((p) => p.name)).toEqual(['Black Chariot', '2 Cold Ones'])

    const chariot = wk.profiles!.find((p) => p.name === 'Black Chariot')!
    // M/WS/BS/I/Ld are printed "-" and must stay absent, not be invented.
    expect(chariot.statLine).toEqual({ S: 7, T: 7, W: 3 })

    const coldOnes = wk.profiles!.find((p) => p.name === '2 Cold Ones')!
    expect(coldOnes.statLine).toEqual({ M: 8, WS: 3, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 2, Ld: 3 })
    expect(coldOnes.nameEs).toBe('2 Gélidos')
  })

})

// OLD-43 — six unit rows and one mount row printed a book TOKEN where this
// repo had stored an invented number. OLD-39's field (ProfileBlock-only,
// Attacks-only) is replaced by `statNotes`, which reaches all three houses — a
// unit's own statLine, a MountOption's, and a ProfileBlock's — and any of the
// nine columns.
//
// Every value below was read off a 400dpi scan of the page named in the test.
describe('OLD-43 — units and mounts print the book\'s own token', () => {
  type NotedRow = {
    army: string
    unit: string
    /** Set for a row that belongs to one of the unit's mounts, not the unit. */
    mount?: string
    column: keyof StatLine
    page: string
    /** The English rendering (`statNotes`). */
    token: string
    /** The Spanish override (`statNotesEs`), when the token is a word. */
    tokenEs?: string
  }

  const NOTED: NotedRow[] = [
    // A — Reino del Caos printed p.85 = PDF 87:
    //   "Bestia de Nurgle  8  3  0  3  5  3  3  1D6  6"
    // Rules text: "Las Bestias pueden efectuar 1D6 ataques".
    { army: 'chaos', unit: 'ch-beasts-of-nurgle', column: 'A', token: '1D6', page: 'Reino del Caos printed p.85' },
    // …and the same printed row, ridden as a mount.
    {
      army: 'chaos', unit: 'ch-lord', mount: 'mount-beast-of-nurgle',
      column: 'A', token: '1D6', page: 'Reino del Caos printed p.85',
    },

    // B — Reino del Caos printed p.90 = PDF 92:
    //   "Engendro del Caos  5D6  3  0  4  5  3  3  1D6  10"
    // Rules text: "un atributo de movimiento de 5D6 centímetros" and "pueden
    // efectuar 1D6 ataques". The cm suffix is deliberate: a dice expression
    // cannot be converted to the inches used everywhere else.
    { army: 'chaos', unit: 'ch-chaos-spawn', column: 'M', token: '5D6cm', page: 'Reino del Caos printed p.90' },
    { army: 'chaos', unit: 'ch-chaos-spawn', column: 'A', token: '1D6', page: 'Reino del Caos printed p.90' },

    // C — Orcos y Goblins bestiary printed p.66 = PDF 68, headers M HA HP F R H I A L:
    //   "Goblin Fanático  5D6  Especial  5  3  1  -  1D3  -"
    // "Especial" spans the HA/HP pair (HA = Especial, HP blank).
    // M is 5D6 CENTIMETRES ("el equivalente del resultado en centímetros").
    { army: 'orcs-and-goblins', unit: 'og-night-goblin-fanatics', column: 'M', token: '5D6cm', page: 'O&G printed p.66' },
    {
      army: 'orcs-and-goblins', unit: 'og-night-goblin-fanatics',
      column: 'WS', token: 'Special', tokenEs: 'Especial', page: 'O&G printed p.66',
    },
    { army: 'orcs-and-goblins', unit: 'og-night-goblin-fanatics', column: 'BS', token: '–', page: 'O&G printed p.66' },
    { army: 'orcs-and-goblins', unit: 'og-night-goblin-fanatics', column: 'I', token: '–', page: 'O&G printed p.66' },
    { army: 'orcs-and-goblins', unit: 'og-night-goblin-fanatics', column: 'Ld', token: '–', page: 'O&G printed p.66' },
    // Attacks is the one cell the book contradicts itself on: the bestiary row
    // above prints 1D3, the army list prints 1D6. OLD-45 settled it in favour
    // of the ARMY LIST, so this row cites p.85 and not p.66 like its siblings.
    // See the dedicated test below for the scope of that ruling.
    { army: 'orcs-and-goblins', unit: 'og-night-goblin-fanatics', column: 'A', token: '1D6', page: 'O&G army list printed p.85 = PDF 87' },

    // D — Halflings bestiary printed p.7 = PDF 5:
    //   "Crazed Cook  2D6  Sp  0  5  2  1  -  D6  -"
    // The printed-12 copy of this row has its Ld clipped by the scan edge; the
    // bestiary copy on printed p.7 prints it legibly as a blank.
    // English book: Movement is ALREADY in inches, so 2D6" and not 2D6cm.
    { army: 'halflings', unit: 'hf-crazed-cooks', column: 'M', token: '2D6"', page: 'Halflings printed p.7' },
    {
      army: 'halflings', unit: 'hf-crazed-cooks',
      column: 'WS', token: 'Sp', tokenEs: 'Esp', page: 'Halflings printed p.7',
    },
    { army: 'halflings', unit: 'hf-crazed-cooks', column: 'I', token: '–', page: 'Halflings printed p.7' },
    { army: 'halflings', unit: 'hf-crazed-cooks', column: 'A', token: 'D6', page: 'Halflings printed p.7' },
    { army: 'halflings', unit: 'hf-crazed-cooks', column: 'Ld', token: '–', page: 'Halflings printed p.7' },

    // E — Norsca. M and A are identical in all three printings of this profile
    // (bestiary PDF 22, the Citadel Journal 7 revision PDF 14, army list PDF 25).
    // "2-10" is the artillery dice (2/4/6/8/10/Misfire) — a RANGE, not a dice
    // expression, which is why the field holds a free token and not a dice shape.
    { army: 'norse', unit: 'no-berserkers', column: 'M', token: '2D6"', page: 'Norsca PDF 22/14/25' },
    { army: 'norse', unit: 'no-berserkers', column: 'A', token: '2-10', page: 'Norsca PDF 22/14/25' },

    // F — Norsca PDF 33 (printed p.21, "NORSE SPECIAL CHARACTERS"):
    //   "The Ravenswyrd  2D6  6  0  4  4  1  4  2-10  10"
    { army: 'norse', unit: 'no-ravenswyrd', column: 'M', token: '2D6"', page: 'Norsca PDF 33' },
    { army: 'norse', unit: 'no-ravenswyrd', column: 'A', token: '2-10', page: 'Norsca PDF 33' },

    // G — OLD-47. Skaven print the Doomwheel twice and identically, in the
    // war-machine rules (printed p.31 = PDF 33) and the army list (printed
    // p.67 = PDF 69): "Rueda  7D6  -  -  7  7  3  1  -  -". The 7D6 is
    // centimetres, as the MOVIMIENTO text on p.31 says.
    { army: 'skaven', unit: 'sk-doomwheel', column: 'M', token: '7D6cm', page: 'Skaven printed p.31 and p.67' },
    { army: 'skaven', unit: 'sk-doomwheel', column: 'WS', token: '–', page: 'Skaven printed p.31 and p.67' },
    { army: 'skaven', unit: 'sk-doomwheel', column: 'BS', token: '–', page: 'Skaven printed p.31 and p.67' },
    { army: 'skaven', unit: 'sk-doomwheel', column: 'A', token: '–', page: 'Skaven printed p.31 and p.67' },
    { army: 'skaven', unit: 'sk-doomwheel', column: 'Ld', token: '–', page: 'Skaven printed p.31 and p.67' },
    { army: 'skaven', unit: 'sk-screaming-bell', column: 'M', token: '–', page: 'Skaven printed p.67' },
    { army: 'skaven', unit: 'sk-screaming-bell', column: 'WS', token: '–', page: 'Skaven printed p.67' },
    { army: 'skaven', unit: 'sk-screaming-bell', column: 'BS', token: '–', page: 'Skaven printed p.67' },
    { army: 'skaven', unit: 'sk-screaming-bell', column: 'A', token: '–', page: 'Skaven printed p.67' },
    { army: 'skaven', unit: 'sk-screaming-bell', column: 'Ld', token: '–', page: 'Skaven printed p.67' },

    // H — OLD-47. Imperio printed p.65 = PDF 67, read at 300 dpi:
    //   "Tanque a Vapor  -  3  3  7  10  5  -  -  10"
    { army: 'empire', unit: 'emp-steam-tank', column: 'M', token: '–', page: 'Imperio printed p.65' },
    { army: 'empire', unit: 'emp-steam-tank', column: 'I', token: '–', page: 'Imperio printed p.65' },
    { army: 'empire', unit: 'emp-steam-tank', column: 'A', token: '–', page: 'Imperio printed p.65' },
  ]

  // A note on an extra profile row, keyed by unit and profile name. Only the
  // chariot chassis needed one before OLD-47, and those are pinned by
  // CHASSIS_DICE_ATTACKS above; this covers every other column.
  const PROFILE_NOTED: Array<{
    army: string
    unit: string
    profile: string
    column: string
    token: string
    page: string
  }> = [
    // The Doomwheel's generator row prints "Especial" in the Wounds column:
    //   "Generador de Piedra Disformidad  -  -  -  -  5  Especial  -  -  -"
    {
      army: 'skaven', unit: 'sk-doomwheel', profile: 'Warpstone Generator',
      column: 'W', token: 'Special', page: 'Skaven printed p.31 and p.67',
    },
    // OLD-77 — the Plague Riders ride the same Beast of Nurgle row as the mount above:
    //   "Bestia de Nurgle  8  3  0  3  5  3  3  1D6  6"
    {
      army: 'chaos', unit: 'ch-plague-riders', profile: 'Beast of Nurgle',
      column: 'A', token: '1D6', page: 'Reino del Caos printed p.85 and p.115',
    },
  ]

  /** The statNotes / statLine pair a row addresses: the unit's, or its mount's. */
  const sourceOf = (row: NotedRow) => {
    const unit = getArmy(row.army)!.units.find((u) => u.id === row.unit)
    expect(unit, `${row.army}: no unit ${row.unit}`).toBeDefined()
    if (!row.mount) return unit!
    const mount = (unit!.mounts ?? []).find((m) => m.id === row.mount)
    expect(mount, `${row.unit}: no mount ${row.mount}`).toBeDefined()
    return mount!
  }

  for (const row of NOTED) {
    const who = row.mount ? `${row.unit}/${row.mount}` : row.unit
    it(`${who} prints ${row.column} as "${row.token}" (${row.page})`, () => {
      const src = sourceOf(row)
      expect(src.statNotes?.[row.column]).toBe(row.token)
      // A note REPLACES the number — the column must not also hold an invented one.
      expect(src.statLine?.[row.column], `${who} statLine.${row.column}`).toBeUndefined()
      if (row.tokenEs) expect(src.statNotesEs?.[row.column]).toBe(row.tokenEs)
      else expect(src.statNotesEs?.[row.column]).toBeUndefined()
    })
  }

  // The invented numbers this issue removes. Stated positively above and
  // negatively here, so a regression that re-adds one fails loudly.
  it('the invented numbers are gone from the six unit statLines', () => {
    const u = (armyId: string, id: string) => getArmy(armyId)!.units.find((x) => x.id === id)!

    const spawn = u('chaos', 'ch-chaos-spawn')
    expect(spawn.statLine).not.toHaveProperty('M') // was 4
    expect(spawn.statLine).not.toHaveProperty('A') // was 1
    expect(spawn.statLine).toEqual({ WS: 3, BS: 0, S: 4, T: 5, W: 3, I: 3, Ld: 10 })

    const beasts = u('chaos', 'ch-beasts-of-nurgle')
    expect(beasts.statLine).not.toHaveProperty('A') // was 1 (the statline() default was 2)
    expect(beasts.statLine).toEqual({ M: 3, WS: 3, BS: 0, S: 3, T: 5, W: 3, I: 3, Ld: 6 })

    const fanatics = u('orcs-and-goblins', 'og-night-goblin-fanatics')
    for (const k of ['M', 'WS', 'BS', 'I', 'Ld'] as const) {
      expect(fanatics.statLine, `fanatics still has ${k}`).not.toHaveProperty(k)
    }

    const cooks = u('halflings', 'hf-crazed-cooks')
    for (const k of ['M', 'WS', 'I', 'A', 'Ld'] as const) {
      expect(cooks.statLine, `crazed cooks still has ${k}`).not.toHaveProperty(k)
    }
    expect(cooks.statLine).toEqual({ BS: 0, S: 5, T: 2, W: 1 })

    for (const id of ['no-berserkers', 'no-ravenswyrd']) {
      const norse = u('norse', id)
      expect(norse.statLine, `${id} still has M`).not.toHaveProperty('M') // was 7
      expect(norse.statLine, `${id} still has A`).not.toHaveProperty('A') // was 6
    }
  })

  // The book contradicts itself on the Fanatic's Attacks: the bestiary row
  // (printed p.66 = PDF 68) prints 1D3, the army list (printed p.85 = PDF 87)
  // prints 1D6. Both were read at 400dpi and both are legible, so this is the
  // book disagreeing with itself rather than a bad scan.
  //
  // OLD-45 — the owner settled it for the ARMY LIST: A is 1D6. The column held
  // "?" while the case was open, which in turn replaced an invented A: 1 that
  // was wrong under both readings.
  //
  // The ruling is scoped to THIS row. Bestiary-vs-army-list conflicts are
  // decided case by case and never by precedent, so neither the Norsca note in
  // source/OFFSETS.md (list wins) nor the Wood Elf wizard ruling (list wins,
  // bestiary progression rejected) decided this one — and this one decides
  // nothing else either.
  //
  // Pinned because the losing reading sits nineteen pages away in the same
  // book: a later pass reading only the bestiary could "correct" it to 1D3.
  it('og-night-goblin-fanatics prints A as "1D6" — the army list wins (OLD-45)', () => {
    const fanatics = getArmy('orcs-and-goblins')!.units.find((u) => u.id === 'og-night-goblin-fanatics')!
    expect(fanatics.statLine).not.toHaveProperty('A')
    expect(fanatics.statNotes?.A).toBe('1D6')
    // Not the bestiary's 1D3, and not the "?" it showed while the case was open.
    expect(fanatics.statNotes?.A).not.toBe('1D3')
    expect(fanatics.statNotes?.A).not.toBe('?')
  })

  // The Berserker's WS/T/I/Ld disagree between printings of its own row. That is
  // a separate finding, explicitly out of scope here — pinned so this change is
  // provably confined to M and A.
  it('no-berserkers keeps every other column exactly as it was (out of scope)', () => {
    const berserkers = getArmy('norse')!.units.find((u) => u.id === 'no-berserkers')!
    expect(berserkers.statLine).toEqual({ WS: 6, BS: 0, S: 4, T: 4, W: 1, I: 4, Ld: 10 })
  })

  it('no-ravenswyrd keeps the seven columns that already matched the book (PDF 33)', () => {
    const rw = getArmy('norse')!.units.find((u) => u.id === 'no-ravenswyrd')!
    expect(rw.statLine).toEqual({ WS: 6, BS: 0, S: 4, T: 4, W: 1, I: 4, Ld: 10 })
    // His companion "The Raven" (12 - 0 4 4 2 5 - 10) was already correct: WS
    // and A are printed "-" and render "–" with no note.
    const raven = rw.profiles!.find((p) => p.name === 'The Raven')!
    expect(raven.statLine).toEqual({ M: 12, BS: 0, S: 4, T: 4, W: 2, I: 5, Ld: 10 })
    expect(raven.statNotes).toBeUndefined()
  })

  it('no unit, mount or profile in any army invents an unpinned stat note', () => {
    // Only rows actually read off a scan may carry one — a note without a
    // citation in a table above is a transcription that never happened.
    // A MountOption object is shared by every character offered that mount (the
    // Beast of Nurgle rides under five different Chaos characters), so a mount
    // row is pinned by its own id rather than by the unit it hangs off.
    const pinned = new Set<string>([
      ...CHASSIS_DICE_ATTACKS.map((r) => `${r.unit}/${r.profile}/A`),
      ...NOTED.map((r) => `${r.mount ?? r.unit}/${r.column}`),
      ...PROFILE_NOTED.map((r) => `${r.unit}/${r.profile}/${r.column}`),
      // The Undead Chariot's own row, ridden by a character (No Muertos p.84).
      'mount-skeleton-chariot/Chariot/A',
    ])
    const check = (key: string, notes?: Record<string, string>) => {
      for (const column of Object.keys(notes ?? {})) {
        expect(pinned.has(`${key}/${column}`), `unpinned stat note on ${key}/${column}`).toBe(true)
      }
    }
    for (const army of ARMIES) {
      for (const unit of army.units) {
        check(unit.id, unit.statNotes)
        check(unit.id, unit.statNotesEs)
        for (const m of unit.mounts ?? []) {
          check(m.id, m.statNotes)
          check(m.id, m.statNotesEs)
        }
        const blocks = [
          ...(unit.profiles ?? []),
          ...(unit.mount ? [unit.mount] : []),
        ]
        for (const m of unit.mounts ?? []) for (const p of m.profiles ?? []) check(`${m.id}/${p.name}`, p.statNotes)
        for (const p of blocks) {
          check(`${unit.id}/${p.name}`, p.statNotes)
          check(`${unit.id}/${p.name}`, p.statNotesEs)
        }
      }
    }
  })
})

describe('OLD-47 — the Doomwheel and the Steam Tank match their printed rows', () => {
  // Both were left out of OLD-46 because their M could not be a number. Read on
  // the scans at 300 dpi: Skaven printed p.31 = PDF 33 and printed p.67 = PDF
  // 69 (identical four-row tables), Imperio printed p.65 = PDF 67.
  const doomwheel = getArmy('skaven')!.units.find((u) => u.id === 'sk-doomwheel')!
  const tank = getArmy('empire')!.units.find((u) => u.id === 'emp-steam-tank')!

  it('the Wheel row is S7 T7 W3 I1, with 7D6cm and four dashes', () => {
    expect(doomwheel.statLine).toEqual({ S: 7, T: 7, W: 3, I: 1 })
    expect(doomwheel.statNotes).toEqual({ M: '7D6cm', WS: '–', BS: '–', A: '–', Ld: '–' })
  })

  it('its other three printed rows are there, with the book\u2019s values', () => {
    const row = (name: string) => doomwheel.profiles!.find((p) => p.name === name)!
    // "Generador de Piedra Disformidad  -  -  -  -  5  Especial  -  -  -"
    expect(row('Warpstone Generator').statLine).toEqual({ T: 5 })
    expect(row('Warpstone Generator').statNotes).toEqual({ W: 'Special' })
    // "Ingeniero Brujo  12  4  4  4  3  1  5  2  10" on p.31; p.67 prints that
    // first cell as 5, which is the same speed in inches (12cm = 5").
    expect(row('Warlock Engineer').statLine).toEqual({
      M: 5, WS: 4, BS: 4, S: 4, T: 3, W: 1, I: 5, A: 2, Ld: 10,
    })
    // "Ratas  -  3  0  3  2  6  1  6  10" — six Wounds is what the rules mean
    // when six wounds kill every rat and the Wheel stops.
    expect(row('Rats').statLine).toEqual({
      WS: 3, BS: 0, S: 3, T: 2, W: 6, I: 1, A: 6, Ld: 10,
    })
  })

  it('the Steam Tank keeps its characteristics and prints dashes in M, I and A', () => {
    expect(tank.statLine).toEqual({ WS: 3, BS: 3, S: 7, T: 10, W: 5, Ld: 10 })
    expect(tank.statNotes).toEqual({ M: '–', I: '–', A: '–' })
  })
})

describe('OLD-38 — the two parked chariot chassis match the book', () => {
  // Reino del Caos printed p.104 = PDF 106, "CARRUAJES DEL CAOS": a single
  // entry prints ONE chassis row ("Carruaje - - - 7 7 3 1 - -") that governs
  // BOTH the Chaos Chariot (crew of 2 Chaos Warriors, drawn by 2 Chaos Steeds,
  // 122 pts) and the Marauder Chariot (crew of 2 Marauders, drawn by 2 War
  // Horses, 80 pts) — one printed chassis, two crew/draught options.
  it('ch-chariot and ch-marauder-chariot share the printed p.104 chassis (S7 T7 W3 I1)', () => {
    const chaos = getArmy('chaos')!

    const chariot = chaos.units.find((u) => u.id === 'ch-chariot')!
    const chariotChassis = chariot.profiles!.find((p) => p.name === 'Chariot')!
    expect(chariotChassis.statLine).toEqual({ S: 7, T: 7, W: 3, I: 1 })

    const marauderChariot = chaos.units.find((u) => u.id === 'ch-marauder-chariot')!
    const marauderChassis = marauderChariot.profiles!.find((p) => p.name === 'Chariot')!
    expect(marauderChassis.statLine).toEqual({ S: 7, T: 7, W: 3, I: 1 })

    // Same printed row → the two chassis objects must be identical.
    expect(marauderChassis.statLine).toEqual(chariotChassis.statLine)
  })

  // 1996 Elfos Silvanos printed p.66 = PDF 68 (repeated p.81 = PDF 83):
  //   "Carruaje de Guerra  -  -  -  -  7  3  -  -  -"
  // Only R(T) and H(W) are printed; F(S), I, A and L are all dashes — unlike
  // every other chariot chassis in this repo. Do NOT pattern-match this to
  // the S7/I1 chassis used elsewhere: adding an S or an I here would invent a
  // game value that is not on the page.
  it('we-war-chariot chassis is T7 W3 ONLY — no Strength, no Initiative (printed p.66/p.81)', () => {
    const woodElves = getArmy('wood-elves')!
    const chariot = woodElves.units.find((u) => u.id === 'we-war-chariot')!
    const chassis = chariot.profiles!.find((p) => p.name === 'Chariot')!

    expect(chassis.statLine).toEqual({ T: 7, W: 3 })
    expect(chassis.statLine).not.toHaveProperty('S')
    expect(chassis.statLine).not.toHaveProperty('I')
  })
})

describe('Reino del Caos printed p.105 — Marauder Horsemen and Chaos Ogres match the book', () => {
  // Reino del Caos printed p.105 = PDF 107, vision-verified. The army-list row
  // "Jinete Bárbaro 10 4 3 4 3 1 4 2 7" agrees with the bestiary row for the
  // Bárbaro del Caos (printed p.76) — no contradiction to arbitrate.
  const chaos = getArmy('chaos')!
  const unit = (id: string) => chaos.units.find((u) => u.id === id)!

  it('the Marauder Horseman rider is BS3 T3, as printed (not BS4 T4)', () => {
    // OLD-49 — the printed row is the rider's own: M 10cm → 4". The War Horse's
    // 20cm → 8" is the mount row underneath.
    expect(unit('ch-marauder-horsemen').statLine).toEqual({
      M: 4, WS: 4, BS: 3, S: 4, T: 3, W: 1, I: 4, A: 2, Ld: 7,
    })
  })

  it('Marauder Horsemen buy only flails and shields — the book offers no cavalry lance', () => {
    // "Cualquier unidad de Jinetes Bárbaros puede equiparse con Flagelos (+2
    // puntos por miniatura). También pueden equiparse con Escudos (+2 …)."
    // OLD-76: the officer and his Chaos armour (p.105) are per-entry, not unit kit.
    const opts = (unit('ch-marauder-horsemen').options ?? [])
      .filter((o) => o.id !== 'standard' && o.id !== 'musician' && !o.id.startsWith('officer'))
      .map((o) => [o.id, o.pointsPerModel])
    expect(opts).toEqual([['flail', 2], ['shield', 2]])
  })

  it('their fast-cavalry tag says shields take it away', () => {
    // Reglamento printed p.23: fast cavalry needs a save no better than 5+.
    // Light armour + horse is 5+; a shield makes it 4+.
    const tags = unit('ch-marauder-horsemen').specialRules ?? []
    expect(tags).not.toContain('Fast cavalry')
    const fast = tags.find((t) => t.startsWith('Fast cavalry'))
    expect(fast).toMatch(/shield/i)
    expect(findRule(fast!)?.id).toBe('fast-cavalry')
  })

  it('Chaos Ogres may take light armour (+2) or heavy armour (+3)', () => {
    // "Armadura Ligera (+2 puntos) o Armadura Pesada (+3 puntos)."
    const cost = (id: string) => unit('ch-ogres').options?.find((o) => o.id === id)?.pointsPerModel
    expect(cost('light-armour')).toBe(2)
    expect(cost('heavy-armour')).toBe(3)
  })
})

describe('OLD-50 — Chaos Dwarf characters buy from the p.55 equipment list', () => {
  // Printed p.55 "VALORES EN PUNTOS DEL EQUIPO", with the legend on printed
  // p.54: * is barred to Chaos Dwarfs and Bull Centaurs, ** to those two and
  // Hobgoblins as well. Every character box on pp.56-57 says the model "puede
  // equiparse con cualquier combinación de armas y armadura permitida a
  // cualquiera de los tipos de tropa de esta lista e incluida en la Lista del
  // Equipo", so these prices are the book's, not estimates.
  const cd = getArmy('chaos-dwarfs')!
  const unit = (id: string) => cd.units.find((u) => u.id === id)!
  const priceOf = (id: string, optionId: string) =>
    unit(id).options?.find((o) => o.id === optionId)?.pointsPerModel

  // The ten rows with no asterisk, open to every character in the list.
  const OPEN_ROWS: Array<[string, number]> = [
    ['shield', 1], ['light-armour', 2], ['heavy-armour', 3],
    ['handgun', 3], ['pistol', 2],
    ['add-hand-weapon', 1], ['two-hand', 2], ['flail', 1], ['halberd', 2], ['spears', 1],
  ]
  // The * rows: Hobgoblin characters only.
  const STARRED_ROWS: Array<[string, number]> = [
    ['bows', 2], ['short-bow', 1], ['javelin', 1], ['sling', 1],
  ]
  // The ** rows, which nobody in this army may take.
  const DOUBLE_STARRED = ['barding', 'longbow', 'crossbow', 'repeater-crossbow', 'cav-lance']

  const CHAOS_DWARF_CHARACTERS = [
    'cd-general', 'cd-sorcerer', 'cd-battle-standard', 'cd-hero',
    'cd-bull-centaur-commander', 'cd-bull-centaur-hero',
  ]
  const ALL = [...CHAOS_DWARF_CHARACTERS, 'cd-hobgoblin-hero']

  it.each(ALL)('%s buys the ten unrestricted rows at the printed price', (id) => {
    for (const [optionId, points] of OPEN_ROWS) expect(priceOf(id, optionId), optionId).toBe(points)
  })

  it.each(CHAOS_DWARF_CHARACTERS)('%s is barred from the * rows (bow, short bow, javelin, sling)', (id) => {
    for (const [optionId] of STARRED_ROWS) expect(priceOf(id, optionId), optionId).toBeUndefined()
  })

  it('the Hobgoblin Hero does get the * rows, since the legend only bars Dwarfs and Bull Centaurs', () => {
    for (const [optionId, points] of STARRED_ROWS) {
      expect(priceOf('cd-hobgoblin-hero', optionId), optionId).toBe(points)
    }
  })

  it.each(ALL)('%s is barred from every ** row', (id) => {
    for (const optionId of DOUBLE_STARRED) expect(priceOf(id, optionId), optionId).toBeUndefined()
  })

  it('the three special characters keep the fixed kit their own boxes give them', () => {
    // pp.63-64 arm Zhatan, Gorduz and Astragoth by name and never offer them
    // the list, so they have no equipment options at all.
    for (const id of ['cd-zhatan', 'cd-gorduz', 'cd-astragoth']) {
      const opts = (unit(id).options ?? []).filter((o) => !isWizardLevelId(o.id))
      expect(opts, id).toHaveLength(0)
    }
  })
})

describe('a model wears one body armour — light, heavy or Chaos (Reglamento p.30, Reino del Caos p.100)', () => {
  // Reglamento printed p.30 = PDF 32, armour-save table: "Escudo y Armadura
  // Ligera o Armadura Pesada" — light and heavy are never worn together.
  // Reino del Caos printed p.100 = PDF 102 adds Chaos armour to the same
  // choice: "Armadura Ligera (+2 puntos), Armadura Pesada (+3 puntos) o
  // Armadura del Caos (+10 puntos)". Any option list offering two of them
  // must put them in one exclusiveGroup, so validateRoster warns
  // (options-exclusive-group) when both are bought. Ids differ by army
  // (Vampire Counts characters use `heavy-armour-char`); a crew's and a
  // rider's armour (`crew-…`/`rider-…`) belong to different models and are
  // not caught here.
  const BODY_ARMOUR = /^(light-armour|heavy-armour|chaos-armour)/
  const offering = ARMIES.flatMap((a) =>
    a.units.flatMap((u) =>
      [u.options ?? [], ...(u.mounts ?? []).map((m) => m.options ?? [])].flatMap((opts) => {
        const armours = opts.filter((o) => BODY_ARMOUR.test(o.id))
        return armours.length >= 2 ? [{ unit: u.id, armours }] : []
      }),
    ),
  )

  it('finds every unit that offers more than one (the sweep is not vacuous)', () => {
    expect(offering.map((x) => x.unit).sort()).toEqual([
      'br-battle-standard', 'br-general', 'br-hero',
      // OLD-50 — the seven Chaos Dwarf characters that carry the p.55
      // equipment list, which offers light armour and heavy armour.
      'cd-battle-standard', 'cd-bull-centaur-commander', 'cd-bull-centaur-hero',
      'cd-general', 'cd-hero', 'cd-hobgoblin-hero', 'cd-sorcerer',
      'ch-battle-standard',
      // OLD-77 — the Beastman characters' p.106-107 list: light or heavy armour.
      // OLD-80: the hound keeper's p.110 kit has light or heavy armour.
      'ch-beast-battle-standard', 'ch-beast-chieftain', 'ch-beast-hound-keeper', 'ch-beastlord',
      'ch-champion', 'ch-hero', 'ch-lord', 'ch-ogres',
      'no-norse-dwarfs',
      // p.78's Equipment List, for every Undead character of pp.79-80.
      'ud-battle-standard', 'ud-general-great-necromancer', 'ud-general-undead-necromancer',
      'ud-general-vampire-lord', 'ud-mummy-tomb-king', 'ud-necromancer', 'ud-skeleton-warriors',
      'ud-undead-knight-lord', 'ud-undead-knight-paladin', 'ud-vampire', 'ud-wraith-paladin',
      'vc-skeletons', 'vc-vampire-bsb', 'vc-vampire-count', 'vc-vampire-lord',
      'vc-vampire-neonate', 'vc-wight-bsb', 'vc-wight-lord',
    ])
  })

  it.each(offering)('$unit: its armours share exclusiveGroup "armour"', ({ armours }) => {
    for (const o of armours) expect(o.exclusiveGroup, o.id).toBe('armour')
  })
})

describe('Reino del Caos pp.100-102 — the Chaos character armoury', () => {
  // Printed p.100 = PDF 102 (Paladín / Héroe / Comandante) and p.102 = PDF 104
  // (Portaestandarte de Batalla), vision-verified: "Lanza de Caballería (+2
  // puntos) en el caso que se trate de una miniatura a caballo"; "Escudo (+1
  // punto), y con Armadura Ligera (+2 puntos), Armadura Pesada (+3 puntos) o
  // Armadura del Caos (+10 puntos). Si la miniatura está montada en un Corcel
  // del Caos, éste puede equiparse con Barda (+4 puntos)."
  const chaos = getArmy('chaos')!
  const unit = (id: string) => chaos.units.find((u) => u.id === id)!
  const WARRIOR_CHARACTERS = ['ch-lord', 'ch-hero', 'ch-champion', 'ch-battle-standard']

  it.each(WARRIOR_CHARACTERS)('%s buys light (+2), heavy (+3) or Chaos (+10) armour, plus a shield (+1)', (id) => {
    const opt = (oid: string) => unit(id).options?.find((o) => o.id === oid)
    expect(opt('shield')?.pointsPerModel).toBe(1)
    expect(opt('light-armour')?.pointsPerModel).toBe(2)
    expect(opt('heavy-armour')?.pointsPerModel).toBe(3)
    expect(opt('chaos-armour')?.pointsPerModel).toBe(10)
    for (const a of ['light-armour', 'heavy-armour', 'chaos-armour']) expect(opt(a)?.exclusiveGroup).toBe('armour')
  })

  it.each(WARRIOR_CHARACTERS)('%s may take a cavalry lance (+2), only when mounted', (id) => {
    const lance = unit(id).options?.find((o) => o.id === 'cav-lance')
    expect(lance?.pointsPerModel).toBe(2)
    expect(lance?.requiresMount).toBe(true)
  })

  it.each(WARRIOR_CHARACTERS)('%s no longer claims to come with Chaos armour — it is a +10 option', (id) => {
    expect(unit(id).specialRules).not.toContain('Chaos armour')
  })

  it.each([...WARRIOR_CHARACTERS, 'ch-sorcerer'])('%s offers the six weapons the book prints, at its prices', (id) => {
    // "un arma de mano adicional (+1 punto), Arma a Dos Manos (+2 puntos),
    // Alabarda (+2 puntos), Lanza (+1 punto), Flagelo (+1 punto), o Lanza de
    // Caballería (+2 puntos)" — the same sentence on printed pp.100, 101
    // (Hechiceros, PDF 103) and 102.
    const weapons = (unit(id).options ?? [])
      .filter((o) => ['add-hand-weapon', 'two-hand', 'halberd', 'spear', 'flail', 'cav-lance'].includes(o.id))
      .map((o) => [o.id, o.pointsPerModel])
    expect(weapons).toEqual([
      ['add-hand-weapon', 1], ['two-hand', 2], ['halberd', 2], ['spear', 1], ['flail', 1], ['cav-lance', 2],
    ])
  })

  it.each(['mark-nurgle', 'mark-slaanesh', 'mark-tzeentch'])('a Chaos Sorcerer bearing %s still costs 84', (markId) => {
    // Printed p.101 (PDF 103): "No deben invertirse puntos adicionales para ello, pues su
    // coste está incluido en el valor básico"; p.56 says the same.
    const entry = { id: 's', unitId: 'ch-sorcerer', size: 1, optionIds: [markId], magicItemIds: [] }
    expect(entryPoints(entry, chaos, [])).toBe(84)
  })

  it('a Chaos Lord still pays for his Mark (Nurgle +40)', () => {
    const entry = { id: 'l', unitId: 'ch-lord', size: 1, optionIds: ['mark-nurgle'], magicItemIds: [] }
    expect(entryPoints(entry, chaos, [])).toBe(255 + 40)
  })

  it('barding (+4) is offered on the Chaos Steed only, to every rider of it', () => {
    for (const u of chaos.units) {
      for (const m of u.mounts ?? []) {
        const barding = (m.options ?? []).filter((o) => /barding/i.test(o.id))
        if (m.id === 'mount-chaos-steed') {
          expect(barding.map((o) => [o.id, o.pointsPerModel]), `${u.id}`).toEqual([['mount-chaos-steed-barding', 4]])
        } else {
          expect(barding, `${u.id} / ${m.id}`).toEqual([])
        }
      }
    }
    // The Sorcerer's own list (printed p.101) offers the same barding.
    expect(unit('ch-sorcerer').mounts?.some((m) => m.id === 'mount-chaos-steed')).toBe(true)
  })

  it('a Chaos Lord on a barded Chaos Steed with a lance costs 255 + 4 + 4 + 2', () => {
    const entry = {
      id: 'l', unitId: 'ch-lord', size: 1, mountId: 'mount-chaos-steed',
      optionIds: ['cav-lance', 'mount-chaos-steed-barding'], magicItemIds: [],
    }
    expect(entryPoints(entry, chaos, [])).toBe(265)
  })
})

// OLD-46 — the Spanish render converts M back to the centimetres the book
// prints (8cm→3", 20→8, …). These profiles had been converted with the wrong
// row of that table, so they would have printed a cm value the book never shows
// (18 cm, 10 cm). Values read off the PDF pages cited.
describe('OLD-46 — Movement converts back to the centimetres the book prints', () => {
  it('Dark Elves: the Hippogriff and both Pegasi move 20 cm = 8" (pp.55, 59, 80)', () => {
    const de = getArmy('dark-elves')!
    const unit = (id: string) => de.units.find((u) => u.id === id)!
    // p.55 MONSTRUOS "Hipogrifo 20 5 0 6 5 5 6 3 8"; p.80 bestiary, same row.
    expect(unit('de-hippogriff').statLine).toEqual({ M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 })
    // p.80 "Pegaso Oscuro 20 3 0 4 4 3 4 2 5" — the lords' monster mount.
    const pegasus = unit('de-general').mounts!.find((m) => m.id === 'mount-dark-pegasus')!
    expect(pegasus.statLine).toEqual({ M: 8, WS: 3, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 5 })
    // p.59 Morathi's profile "Pegaso Negro 20 3 0 4 4 3 4 2 5" (Sulephet); p.55 same row.
    const sulephet = unit('de-morathi').profiles!.find((p) => p.name === 'Black Pegasus (Sulephet)')!
    expect(sulephet.statLine).toEqual({ M: 8, WS: 3, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 5 })
  })

  it('Dwarfs: Josef Bugman moves 8 cm = 3", like every Dwarf (p.95)', () => {
    const bugman = getArmy('dwarfs')!.units.find((u) => u.id === 'dw-josef-bugman')!
    // p.95 "Josef Bugman 8 6 5 4 5 2 4 3 10".
    expect(bugman.statLine).toEqual({ M: 3, WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 10 })
  })
})

// OLD-63 — each special character pays the extras his own page prices on top
// of the headline: fixed magic items, fixed extras, counted options. Every data
// task adds its rows here BEFORE changing the data and watches them fail.
describe('OLD-63: special characters charge their book extras', () => {
  // The optional fifth element adds entry fields (a mount, option counts).
  const rows: [string, string, string[], number, Partial<RosterEntry>?][] = [
    // Imperio p.67-68: 110 + Hammer of Sigmar 100 + Silver Seal 75.
    ['empire', 'emp-karl-franz', [], 285],
    // Imperio p.69-70: 150 + Staff of Power 80 + Jade Griffon 75 + Horn of Sigismund 35.
    ['empire', 'emp-volkmar', [], 340],
    // Imperio p.70-71: 290 + Staff of Volans 75.
    ['empire', 'emp-supreme-patriarch', [], 365],
    // Imperio p.71: 110 + Runefang 30.
    ['empire', 'emp-kurt-helborg', [], 140],
    // Imperio p.72: 90 + Runefang 30 + Talisman of Ulric 25.
    ['empire', 'emp-boris-todbringer', [], 145],
    // Imperio p.72: 90 + Runefang 30.
    ['empire', 'emp-aldebrand-ludenhof', [], 120],
    // Imperio p.72-73: 90 + Runefang 30 + Dragon Bow 40.
    ['empire', 'emp-valmir-von-raukov', [], 160],
    // Imperio p.73: 110 + Runefang 30.
    ['empire', 'emp-marius-leitdorf', [], 140],
    // Imperio p.74: 200 + Fearfrost 100.
    ['empire', 'emp-zarina-katarin', [], 300],
    // Enanos p.90: 174 + Weapon Runes 170 + Defence Runes 100 + Talismanic Runes 50.
    ['dwarfs', 'dw-king-kazador', [], 494],
    // Enanos p.91: 210 + 90 + 55 + 70.
    ['dwarfs', 'dw-ungrim-ironfist', [], 425],
    // Enanos p.92: 309 + 165 + 150 + 45.
    ['dwarfs', 'dw-kragg-the-grim', [], 669],
    // Enanos p.93: 225 + Hacha de Gotrek 125.
    ['dwarfs', 'dw-gotrek', [], 350],
    // Enanos p.93: 77 + Espada de Felix 50 (Espada de Bronce Fulgurante).
    ['dwarfs', 'dw-felix', [], 127],
    // Enanos p.95: 111 + Weapon Runes 40 + Jarra de Cerveza Runica 25 (the card says 50).
    ['dwarfs', 'dw-josef-bugman', [], 176],
    // Enanos p.96: 130 + Weapon Runes 25 + Defence Runes 55.
    ['dwarfs', 'dw-burlok-damminson', [], 210],
    // Enanos p.94: 160 + Gran Libro 50 + Corona 75 + Armadura de Skaldor 75 + Hacha de Grimnir 125.
    ['dwarfs', 'dw-thorgrim', [], 485],
    // ... + Trono del Poder 140: a player choice (owner ruling 2026-10-26).
    ['dwarfs', 'dw-thorgrim', ['throne-of-power'], 625],
    // Skaven p.69: 380 + Destripahuesos 45 (always beside Thanquol).
    ['skaven', 'sk-thanquol', [], 425],
    // Skaven p.70: 225 + Liber Bubonicus 75 + Baculo de Corrupcion 100.
    ['skaven', 'sk-skrolk', [], 400],
    // Skaven p.71: 315 + Tormenta Demoniaca 25.
    ['skaven', 'sk-ikit-claw', [], 340],
    // Skaven p.73: 230 + Brazaletes de Poder 40 + Capa de las Sombras 75.
    ['skaven', 'sk-snitch', [], 345],
    // Skaven p.74: 138 + Degolladora de Enanos 50 + Armadura de Disformidad 50.
    ['skaven', 'sk-queek', [], 238],
    // Elfos Silvanos p.70-71: 300 + Lanza de Kurnous 50 + Cuerno de la Caceria Salvaje 50 + Capa de Isha 50
    // (hounds are a counted option, +5 each: see points.test.ts).
    ['wood-elves', 'we-orion', [], 450],
    // Elfos Silvanos p.71-72: 366 + Baculo de Olmo 50 + Bellotas 25 + Venablo de Muerte 25 + Vino de Bayas 25.
    ['wood-elves', 'we-ariel', [], 491],
    // Elfos Silvanos p.74: 59 + Othu el Buho 15 + Baculo de los Augurios 30.
    ['wood-elves', 'we-naieth', [], 104],
    // Elfos Silvanos p.75: 240 + Pintura de Guerra 5 + Talisman de Qwarr 15 + Lanza de Daith 25 + Gwandor 95.
    ['wood-elves', 'we-thalandor', [], 380],
    // Elfos Silvanos p.76: 101 + Estandarte de Athel Loren 50 + Corcel Elfico con Barda 7.
    ['wood-elves', 'we-lothlann', [], 158],
    // Elfos Silvanos p.77: 54 + Flecha Lluvia de Muerte 25.
    ['wood-elves', 'we-scarloc', [], 79],
    // Elfos Silvanos p.77-78: 75 + Tambor de Piel de Orco 25.
    ['wood-elves', 'we-wychwethyl', [], 100],
    // Elfos Silvanos p.78: 106 + Escudo de Bronce 10 + Arco de Loren 50.
    ['wood-elves', 'we-sceolan', [], 166],
    // Elfos Silvanos p.79: 51 + Halcones 15 + Flagelo de Garras 25.
    ['wood-elves', 'we-skaw', [], 91],
    // Elfos Silvanos p.80: 90 + Tigres Dientes de Sable 66 + Boleadoras 10.
    ['wood-elves', 'we-gruarth', [], 166],
    // Elfos Oscuros p.56-57: 350 + Corona de Hierro 50 + Armadura del Rey Brujo 60 + Escudo Antihechizos 50
    // + Destructora 75 + Carruaje Negro 90.
    ['dark-elves', 'de-witch-king', [], 675],
    // Elfos Oscuros p.59: 327 + Espada Oscura 15 + Amuleto Ambar 25 + Pergamino de Energia 30
    // + Pergamino de Dispersion 25 + Pegaso Negro 50.
    ['dark-elves', 'de-morathi', [], 472],
    // Elfos Oscuros p.60-61: 207 + Espada de Muerte 100 + Espada Defensora 20 + Amuleto del Fuego 25 + Manticora 200.
    ['dark-elves', 'de-hellebron', [], 552],
    // Elfos Oscuros p.58: 134 + Latigo de la Agonia 25 + Armadura de la Suerte 15 + Escudo Encantado 5
    // + Dragon Negro 450.
    ['dark-elves', 'de-rakarth', [], 629],
    // Elfos Oscuros p.60: 105 + Espada de Hierro Encantado 20 + Armadura de Hierro Meteorico 25.
    ['dark-elves', 'de-kouran', [], 150],
    // Elfos Oscuros p.61-62: 123 + Hacha de los Verdugos 50 + Amuleto Negro 50.
    ['dark-elves', 'de-tullaris', [], 223],
    // Elfos Oscuros p.62-63: 115 + Corazon del Infortunio 25 + Pocion de Fuerza 10.
    ['dark-elves', 'de-shadowblade', [], 150],
    // No Muertos p.86: 475 + Mortis 35 + Armadura Negra 100 + Libro de Nagash 100 + Baculo del Poder 40.
    ['undead', 'ud-nagash', [], 750],
    // No Muertos p.91: 350 + Baculo de Condenacion 50 + Espada Funeraria 50 + Libro Maldito 25 + Carruaje 50.
    ['undead', 'ud-arkhan-the-black', [], 525],
    // No Muertos p.92: 160 + Armadura del Defensor 50 + Hacha Negra 125.
    ['undead', 'ud-krell', [], 335],
    // No Muertos p.94: 210 + Baculo de Osiris 50 + Corona 75 (the card says 50) + Flagelo de Craneos 30.
    ['undead', 'ud-settra', [], 365],
    // No Muertos p.95: 410 + Espada Runica del Caos 65 + Baculo Llameante 50 + Manticora 200.
    ['undead', 'ud-dieter-helsnicht', [], 725],
    // Orcos y Goblins p.90: 130 + Corona de la Hechiceria 125 + Serpiente Alada 180.
    ['orcs-and-goblins', 'og-azhag', [], 435],
    // Orcos y Goblins p.90: 90 (the Wolf Chariot is a mount, tested below).
    ['orcs-and-goblins', 'og-oglok', [], 90],
    // Orcos y Goblins p.91: 80 + Hacha de Grom 50 + Niblit 65 + Carruaje 62.
    ['orcs-and-goblins', 'og-grom', [], 257],
    // Orcos y Goblins p.91: 120 + Morgor la Mutiladora 125.
    ['orcs-and-goblins', 'og-gorbad', [], 245],
    // Orcos y Goblins p.92: 90 and 150, no extras of their own.
    ['orcs-and-goblins', 'og-gorfang', [], 90],
    ['orcs-and-goblins', 'og-morglum', [], 150],
    // Orcos y Goblins p.93: 80 + Pincho de Skarsnik 75 + Gobbla 50.
    ['orcs-and-goblins', 'og-skarsnik', [], 205],
    // Bretonnia p.66: "Each character's points value is a total that includes
    // equipment, mount, magic items". The page items are included and locked.
    // p.67: Crown of Bretonnia and Armour of Brilliance (Magia: Armadura Brillante).
    ['bretonnia', 'br-louen-leoncoeur', [], 505],
    // p.69: Morning Star of Fracasse (Magia: Flagelo de Fracasse).
    ['bretonnia', 'br-odo', [], 110],
    // p.70: Blade of Couronne; "may ride a barded Bretonnian Warhorse (+3 points)".
    ['bretonnia', 'br-tancred', [], 265],
    ['bretonnia', 'br-tancred', [], 268, { mountId: 'mount-warhorse' }],
    // p.73-74: Banner of the Lady of the Lake.
    ['bretonnia', 'br-armand', [], 235],
    // Paladines del Caos p.20-21: "Valor incluido en el total."
    ['chaos', 'ch-mordrek', [], 398],
    // Norsca PDF 34: 130 + Dragon Slayer 125 + Thorim's Ring 30.
    ['norse', 'no-keorl-thunderhand', [], 285],
    // Norsca PDF 32: 316 + Gift of Loki 100 + Runes 30.
    ['norse', 'no-sturmjarl', [], 446],
    // ... at the item-card prices of PDF 35 (50 + 75): user choice (owner ruling 2026-10-26).
    ['norse', 'no-sturmjarl', ['card-prices'], 441],
    // Condes Vampiro p.69: each character's value is his total cost, items included.
    ['vampire-counts', 'vc-dieter-helsnicht', [], 690],
    ['vampire-counts', 'vc-heinrich-kemmler', [], 450],
    ['vampire-counts', 'vc-krell', [], 280],
    ['vampire-counts', 'vc-vlad-von-carstein', [], 680],
    // Dogs of War p.64-65: Mydas, the Sheikh, the pay chest and 5 bodyguards, 210;
    // each extra bodyguard 12; standard bearer and musician at double, 24 each.
    ['dogs-of-war', 'dow-mydas', [], 210],
    ['dogs-of-war', 'dow-mydas', [], 270, { optionCounts: { 'extra-bodyguards': 5 } }],
    ['dogs-of-war', 'dow-mydas', ['bodyguard-standard', 'bodyguard-musician'], 258],
    ['dogs-of-war', 'dow-mydas', ['bodyguard-standard'], 414, { optionCounts: { 'extra-bodyguards': 15 } }],
    // p.67: 176 including magic items.
    ['dogs-of-war', 'dow-marco-colombo', [], 176],
    // Altos Elfos pp.81-94 and Lizardmen pp.79-89 print each item's price beside a
    // headline and never say whether the headline holds them. Default: today's
    // headline. 'items-on-top' adds the page items: user choice (owner ruling 2026-10-26).
    // Altos Elfos p.82: 285; + Piedra de Medianoche 50 + Corona Sombria 15 + Arco Lunar 50.
    ['high-elves', 'he-alith-anar', [], 285],
    ['high-elves', 'he-alith-anar', ['items-on-top'], 400],
    // p.83: 467; + Espada Colmillo 50 + Yelmo de Yvresse 10 + Talisman de Hoeth 85.
    ['high-elves', 'he-eltharion', [], 467],
    ['high-elves', 'he-eltharion', ['items-on-top'], 612],
    // p.89: 555; + Capa de Estrellas 45 + Espada de Bel-Korhadris 60 + Libro del Fenix 75 + Baculo de Cyeos 25.
    ['high-elves', 'he-belannaer', [], 555],
    ['high-elves', 'he-belannaer', ['items-on-top'], 760],
    // p.91: 198; + Hacha Chayal 65 + Piel de Charandis 10.
    ['high-elves', 'he-korhil', [], 198],
    ['high-elves', 'he-korhil', ['items-on-top'], 273],
    // p.92: 425; + Colmillo Solar 125 + Armadura del Dragon de Aenarion 75 + Corazon de Avelorn 50.
    ['high-elves', 'he-tyrion', [], 425],
    ['high-elves', 'he-tyrion', ['items-on-top'], 675],
    // p.93: 630; + Baculo Lunar 20 + Corona de Guerra de Saphery 125 + Espada de Teclis 100 + Pergamino de Hoeth 55.
    ['high-elves', 'he-teclis', [], 630],
    ['high-elves', 'he-teclis', ['items-on-top'], 930],
    // p.94: 275; + Lanza Estelar 60 + Cuerno del Dragon 15 + Armadura de Caledor 30 (his dragon is a mount).
    ['high-elves', 'he-imrik', [], 275],
    ['high-elves', 'he-imrik', ['items-on-top'], 380],
    // Lizardmen pp.79-80: 620; + Standard 25 + Death Mask 50 + Mace 50 + Amulet 25 + Glyph 20.
    ['lizardmen', 'lz-venerable-lord-kroak', [], 620],
    ['lizardmen', 'lz-venerable-lord-kroak', ['items-on-top'], 790],
    // p.85: 105; + Piranha Blade 35.
    ['lizardmen', 'lz-itzi-bitzi', [], 105],
    ['lizardmen', 'lz-itzi-bitzi', ['items-on-top'], 140],
    // p.86: 120; + Dagger of Sotek 50 + Totem of Sotek 10.
    ['lizardmen', 'lz-tenehuini', [], 120],
    ['lizardmen', 'lz-tenehuini', ['items-on-top'], 180],
    // p.89: 900; + Cobra Mace 15 + Plaque of Tepec 50 + Plaque of Xoloc 50 + Itxi Grubs 50
    // + Egg of the Quango 10 + Sunburst Standard of Hexoatl 50.
    ['lizardmen', 'lz-lord-mazdamundi', [], 900],
    ['lizardmen', 'lz-lord-mazdamundi', ['items-on-top'], 1125],
  ]

  it.each(rows)('%s %s with %j costs %d', (armyId, unitId, optionIds, expected, extra) => {
    const entry: RosterEntry = { id: 'e', unitId, size: 1, optionIds, magicItemIds: [], ...extra }
    expect(entryPoints(entry, getArmy(armyId)!, [])).toBe(expected)
  })

  // A locked item cannot be bought on top: a stale pick (a roster saved before
  // OLD-63 ticked it by hand) adds nothing, and toggling it changes nothing.
  it.each([
    ['bretonnia', 'br-louen-leoncoeur', 'mi-crown-of-bretonnia', 505],
    ['bretonnia', 'br-louen-leoncoeur', 'mi-shining-armour', 505],
    ['bretonnia', 'br-odo', 'mi-flail-of-fracasse', 110],
    ['bretonnia', 'br-tancred', 'mi-sword-of-couronne', 265],
    ['bretonnia', 'br-armand', 'mi-banner-of-the-lady-of-the-lake', 235],
    ['chaos', 'ch-mordrek', 'mi-sword-of-transformation', 398],
    ['chaos', 'ch-mordrek', 'mi-chaos-runeshield', 398],
    ['norse', 'no-keorl-thunderhand', 'mi-dragon-slayer', 285],
    ['norse', 'no-keorl-thunderhand', 'mi-thorims-ring', 285],
    ['norse', 'no-sturmjarl', 'mi-gift-of-loki', 446],
    ['norse', 'no-sturmjarl', 'mi-norse-runes', 446],
    ['vampire-counts', 'vc-dieter-helsnicht', 'mi-flaming-staff-of-death', 690],
    ['vampire-counts', 'vc-dieter-helsnicht', 'mi-rune-sword-of-chaos-of-grungni-iron-heart', 690],
    ['vampire-counts', 'vc-dieter-helsnicht', 'mi-power-scroll', 690],
    ['vampire-counts', 'vc-heinrich-kemmler', 'mi-funereal-sword-of-chaos', 450],
    ['vampire-counts', 'vc-heinrich-kemmler', 'mi-skull-staff', 450],
    ['vampire-counts', 'vc-krell', 'mi-black-axe-of-krell', 280],
    ['vampire-counts', 'vc-krell', 'mi-armour-of-the-defender', 280],
    ['vampire-counts', 'vc-vlad-von-carstein', 'mi-carstein-ring', 680],
    ['high-elves', 'he-eltharion', 'mi-talisman-of-hoeth', 467],
    ['high-elves', 'he-teclis', 'mi-war-crown-of-saphery', 630],
    ['high-elves', 'he-teclis', 'mi-sword-of-teclis', 630],
    ['high-elves', 'he-imrik', 'mi-star-lance', 275],
    ['lizardmen', 'lz-tenehuini', 'mi-dagger-of-sotek', 120],
  ])('%s %s cannot buy its fixed %s again (stays %d)', (armyId, unitId, itemId, expected) => {
    const a = getArmy(armyId)!
    const entry: RosterEntry = { id: 'e', unitId, size: 1, optionIds: [], magicItemIds: [itemId] }
    expect(entryPoints(entry, a, [])).toBe(expected)
    const roster: Roster = { id: 'r', name: 'R', armyId, pointsLimit: 3000, entries: [{ ...entry, magicItemIds: [] }] }
    expect(toggleMagicItem(roster, 'e', itemId, a)).toBe(roster)
  })

  // Condes Vampiro p.70: Dieter's 690 holds Staff, Rune Sword and Power Scroll,
  // three carried items against his level 4 allowance of four.
  it('Dieter carries three locked items inside 690', () => {
    const a = getArmy('vampire-counts')!
    const unit = a.units.find((u) => u.id === 'vc-dieter-helsnicht')!
    const entry: RosterEntry = { id: 'e', unitId: unit.id, size: 1, optionIds: [], magicItemIds: [] }
    const carried = carriedMagicItems(entry, unit, a)
    expect(carried.map((c) => c.item.id)).toEqual([
      'mi-flaming-staff-of-death',
      'mi-rune-sword-of-chaos-of-grungni-iron-heart',
      'mi-power-scroll',
    ])
    expect(carried.every((c) => c.fixed && c.included && c.points === 0)).toBe(true)
    expect(unit.fixedMagicItems!.length).toBeLessThanOrEqual(MAGIC_ITEM_ALLOWANCE[unit.characterRank!])
    expect(MAGIC_ITEM_ALLOWANCE[unit.characterRank!]).toBe(4)
  })

  // Norsca PDF 34 and 32 print the headline without the items: Keorl 130,
  // Sturmjarl 316. The items are priced as fixed items, so the totals hold.
  it('Keorl and Sturmjarl carry the bare page headline and price their items as fixed items', () => {
    const norse = getArmy('norse')!
    const keorl = norse.units.find((u) => u.id === 'no-keorl-thunderhand')!
    const sturmjarl = norse.units.find((u) => u.id === 'no-sturmjarl')!
    expect(keorl.pointsPerModel).toBe(130)
    expect(keorl.fixedMagicItems).toEqual([{ id: 'mi-dragon-slayer' }, { id: 'mi-thorims-ring' }])
    expect(sturmjarl.pointsPerModel).toBe(316)
    expect(sturmjarl.fixedMagicItems).toEqual([
      { id: 'mi-gift-of-loki', points: 100, pointsWithOption: 50, pointsOptionId: 'card-prices' },
      { id: 'mi-norse-runes', points: 30, pointsWithOption: 75, pointsOptionId: 'card-prices' },
    ])
    // The cards (PDF 35) price them at 50 and 75.
    expect(norse.magicItems.find((i) => i.id === 'mi-gift-of-loki')!.points).toBe(50)
    expect(norse.magicItems.find((i) => i.id === 'mi-norse-runes')!.points).toBe(75)
  })

  // Dogs of War p.67: the Navigator's Telescope is a special rule, not one of
  // Marco's three magic items.
  it("lists Marco Colombo's three magic items apart from the Telescope", () => {
    const marco = getArmy('dogs-of-war')!.units.find((u) => u.id === 'dow-marco-colombo')!
    expect(marco.specialRules).toContain('Fixed magic items: Gem of Lustria (ward), Gourd of Lustrian Wine, Scroll of Araby')
    expect(marco.specialRules).toContain("Navigator's Telescope (special rule, not a magic item)")
  })

  // Imperio p.67-68: Karl Franz rides a Barded Warhorse (+7) or a Monster; the
  // Griffon (+150) is his favourite, no longer included in his headline.
  it.each([
    ['mount-barded-warhorse', 292],
    ['mount-griffon', 435],
  ])('Karl Franz on %s costs %d', (mountId, expected) => {
    const entry: RosterEntry = { id: 'e', unitId: 'emp-karl-franz', size: 1, optionIds: [], magicItemIds: [], mountId }
    expect(entryPoints(entry, getArmy('empire')!, [])).toBe(expected)
  })

  it('Karl Franz, Helborg and the Patriarch share one mount list', () => {
    const empire = getArmy('empire')!
    const mountIds = (id: string) => empire.units.find((u) => u.id === id)!.mounts?.map((m) => m.id)
    expect(mountIds('emp-karl-franz')).toBeDefined()
    expect(mountIds('emp-karl-franz')).toEqual(mountIds('emp-kurt-helborg'))
    expect(mountIds('emp-karl-franz')).toEqual(mountIds('emp-supreme-patriarch'))
    expect(empire.units.find((u) => u.id === 'emp-karl-franz')!.profiles).toBeUndefined()
  })

  // Orcos y Goblins p.88 and pp.90-93: Oglok, Gorfang, Morglum and Skarsnik may enter battle in a
  // chariot (Wolf Chariot 65, Boar Chariot 81 on p.88); the generic Orc characters keep their list.
  it.each([
    ['og-oglok', 'mount-wolf-chariot', 155],
    ['og-gorfang', 'mount-wolf-chariot', 155],
    ['og-morglum', 'mount-wolf-chariot', 215],
    ['og-skarsnik', 'mount-wolf-chariot', 270],
    ['og-skarsnik', 'mount-boar-chariot', 286],
  ])('%s on %s costs %d', (unitId, mountId, expected) => {
    const entry: RosterEntry = { id: 'e', unitId, size: 1, optionIds: [], magicItemIds: [], mountId }
    expect(entryPoints(entry, getArmy('orcs-and-goblins')!, [])).toBe(expected)
  })

  it('only the special Orcs may ride a Wolf Chariot; the generic Orc characters may not', () => {
    const og = getArmy('orcs-and-goblins')!
    const mountIds = (id: string) => og.units.find((u) => u.id === id)!.mounts!.map((m) => m.id)
    for (const id of ['og-oglok', 'og-gorfang', 'og-morglum']) {
      expect(mountIds(id), id).toContain('mount-wolf-chariot')
      expect(mountIds(id), id).toContain('mount-boar-chariot')
      expect(mountIds(id), id).toContain('mount-war-boar')
    }
    expect(mountIds('og-skarsnik')).toEqual(['mount-boar-chariot', 'mount-wolf-chariot'])
    for (const id of ['og-warboss-orc', 'og-warboss-black-orc', 'og-bigboss-orc', 'og-bsb-orc']) {
      expect(mountIds(id), id).not.toContain('mount-wolf-chariot')
    }
  })

  it('Volkmar fixes his three items and has exactly three slots', () => {
    const empire = getArmy('empire')!
    const volkmar = empire.units.find((u) => u.id === 'emp-volkmar')!
    expect(volkmar.magicItemSlots).toBe(3)
    expect(volkmar.fixedMagicItems!.map((f) => f.id)).toEqual([
      'mi-staff-of-power-grand-theogonist', 'mi-jade-griffon', 'mi-horn-of-sigismund',
    ])
  })

  // Magia p.36 and p.73 print a dash in the restriction column of the Armour of
  // the Defender: every army may take it, Krell wears it by his page.
  it('the Armour of the Defender is in every army pool, once', () => {
    for (const a of ARMIES) {
      const copies = a.magicItems.filter((i) => i.id === 'mi-armour-of-the-defender')
      expect(copies, a.id).toHaveLength(1)
      expect(copies[0].restrictedTo, a.id).toBeUndefined()
    }
  })

  // Settra's page prices the Crown at +75; the card (Magia p.38 and p.74) says 50
  // for every other Tomb King.
  it("Settra's Crown costs 75 on his page and 50 on the card", () => {
    const undead = getArmy('undead')!
    const settra = undead.units.find((u) => u.id === 'ud-settra')!
    expect(settra.fixedMagicItems!.find((f) => f.id === 'mi-crown-of-the-tomb-king')!.points).toBe(75)
    expect(undead.magicItems.find((i) => i.id === 'mi-crown-of-the-tomb-king')!.points).toBe(50)
  })

  // Every page that states the number counts the fixed items inside the
  // character's allowance (Imperio p.67-68, p.70-71, p.71, p.74; No Muertos
  // p.95; Norsca PDF 34). A page that fixes more than the rank allows sets
  // `magicItemSlots` to the page's own number.
  // OLD-69: a rune group flagged magicItem fills a slot like a fixed item.
  it("every unit's fixed magic items and runic items fit its allowance", () => {
    const runic = (u: (typeof ARMIES)[number]['units'][number]) => (u.fixedExtras ?? []).filter((x) => x.magicItem).length
    const withFixed = ARMIES.flatMap((a) => a.units.filter((u) => (u.fixedMagicItems?.length ?? 0) + runic(u) > 0))
    expect(withFixed.length).toBeGreaterThan(0)
    for (const u of withFixed) {
      const allowance = u.magicItemSlots ?? (u.characterRank ? MAGIC_ITEM_ALLOWANCE[u.characterRank] : 0)
      expect((u.fixedMagicItems?.length ?? 0) + runic(u), u.id).toBeLessThanOrEqual(allowance)
    }
  })
})

// OLD-67 — special-character profiles that did not match the printed books. Each row
// is the book's own profile (M WS BS S T W I A Ld, Spanish books M in cm converted
// through MOVEMENT_CM), checked against the scans; see CITATIONS.md for the pages.
describe('special character profiles match the printed books (OLD-67)', () => {
  type Row = { army: string; id: string; page: string; stats: [number, number, number, number, number, number, number, number, number] }
  const toStatLine = (s: Row['stats']): StatLine => ({ M: s[0], WS: s[1], BS: s[2], S: s[3], T: s[4], W: s[5], I: s[6], A: s[7], Ld: s[8] })
  const rows: Row[] = [
    { army: 'empire', id: 'emp-volkmar', page: 'Imperio p.69', stats: [4, 5, 3, 4, 4, 3, 5, 3, 10] },
    { army: 'empire', id: 'emp-aldebrand-ludenhof', page: 'Imperio p.72', stats: [4, 5, 5, 4, 4, 3, 4, 3, 9] },
    { army: 'empire', id: 'emp-marius-leitdorf', page: 'Imperio p.73', stats: [4, 5, 5, 4, 4, 3, 4, 3, 9] },
    { army: 'dwarfs', id: 'dw-felix', page: 'Enanos p.93', stats: [4, 6, 5, 4, 4, 2, 5, 3, 8] },
    { army: 'dwarfs', id: 'dw-ungrim-ironfist', page: 'Enanos p.91', stats: [3, 7, 6, 4, 5, 3, 5, 4, 10] },
    { army: 'bretonnia', id: 'br-armand', page: 'Bretonia p.73', stats: [4, 5, 4, 4, 3, 1, 4, 2, 9] },
    { army: 'lizardmen', id: 'lz-oxayotl', page: 'Hombres Lagarto p.83', stats: [6, 4, 5, 4, 4, 3, 7, 3, 7] },
    { army: 'undead', id: 'ud-vlad-von-carstein', page: 'No Muertos p.87', stats: [6, 8, 6, 7, 6, 4, 9, 4, 10] },
    { army: 'undead', id: 'ud-isabella-von-carstein', page: 'No Muertos p.88', stats: [6, 7, 5, 6, 5, 3, 8, 3, 9] },
    { army: 'vampire-counts', id: 'vc-krell', page: 'Condes Vampiro p.72', stats: [4, 5, 0, 4, 5, 3, 5, 3, 10] },
    { army: 'vampire-counts', id: 'vc-isabela-von-carstein', page: 'Condes Vampiro p.78', stats: [6, 6, 4, 6, 5, 2, 7, 2, 8] },
    { army: 'dark-elves', id: 'de-morathi', page: 'Elfos Oscuros p.59', stats: [5, 4, 4, 4, 4, 4, 9, 3, 9] },
  ]
  const unitOf = (armyId: string, unitId: string) => {
    const unit = getArmy(armyId)?.units.find((u) => u.id === unitId)
    expect(unit, `${armyId}/${unitId}`).toBeDefined()
    return unit!
  }

  it.each(rows)('$id: $page', ({ army, id, stats }) => {
    expect(unitOf(army, id).statLine).toEqual(toStatLine(stats))
  })

  it('Gorthor: the two Tuskgors pull his chariot with the printed profile (Paladines del Caos p.44)', () => {
    const tuskgors = unitOf('chaos', 'ch-gorthor').profiles?.find((p) => p.name === '2 Tuskgors')
    expect(tuskgors?.statLine).toEqual({ M: 7, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 2, A: 1, Ld: 3 })
  })

  it("Mordrek's Barded Chaos Steed carries the printed Corcel del Caos row (Paladines del Caos p.20)", () => {
    const steed = unitOf('chaos', 'ch-mordrek').profiles?.find((p) => p.name === 'Barded Chaos Steed')
    expect(steed?.statLine).toEqual({ M: 8, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 1, Ld: 5 })
  })

  it("Bretonnia: Suliman's and Jules' retainer rows carry the printed profile (Bretonia p.69, p.72)", () => {
    const rules = (id: string) => unitOf('bretonnia', id).specialRules ?? []
    expect(rules('br-odo')).toContain('Accompanied by Suliman le Saracen (WS4 BS4 S4 T3 W1 I4 A2 Ld7)')
    expect(rules('br-tristan')).toContain('Accompanied by Jules le Jongleur (WS3 BS3 S3 T3 W1 I4 A1 Ld7)')
    expect(RULE_PHRASE_ES['Accompanied by Suliman le Saracen (WS4 BS4 S4 T3 W1 I4 A2 Ld7)']).toBe('Acompañado por Suliman le Saracen (HA4 HP4 F4 R3 H1 I4 A2 L7)')
    expect(RULE_PHRASE_ES['Accompanied by Jules le Jongleur (WS3 BS3 S3 T3 W1 I4 A1 Ld7)']).toBe('Acompañado por Jules le Jongleur (HA3 HP3 F3 R3 H1 I4 A1 L7)')
  })
})

// OLD-70: an item must carry one name everywhere on a character's sheet, in the
// locked row, the special-rule tag and the Spanish tag.
describe('item names agree within one character sheet (OLD-70)', () => {
  const unitOf = (armyId: string, unitId: string) => getArmy(armyId)!.units.find((u) => u.id === unitId)!
  const tagStarting = (u: { specialRules?: string[] }, prefix: string) => (u.specialRules ?? []).find((r) => r.startsWith(prefix))!

  // Paladines del Caos p.21: the sword is "Espada de la Transformación", the reward "Condenación Eterna".
  it("Mordrek's tag names the Sword of Transformation, as his locked row does", () => {
    const tag = tagStarting(unitOf('chaos', 'ch-mordrek'), 'Fixed magic items')
    expect(tag).toBe('Fixed magic items: Sword of Transformation (50), Chaos Runeshield (50), Eternal Damnation reward (15)')
    expect(RULE_PHRASE_ES[tag]).toBe(
      'Objetos mágicos fijos: Espada de la Transformación (50), Escudo Rúnico del Caos (50), recompensa Condenación Eterna (15)',
    )
    expect(getArmy('chaos')!.magicItems.find((i) => i.id === 'mi-sword-of-transformation')!.name).toBe('Sword of Transformation')
  })

  it('Mordrek\'s Eternal Damnation rule uses the printed "Condenación Eterna"', () => {
    const tag = (unitOf('chaos', 'ch-mordrek').specialRules ?? []).find((r) => r.startsWith('Eternal Damnation'))!
    expect(RULE_PHRASE_ES[tag]).toMatch(/^Condenación Eterna — /)
  })

  // Bretonnia p.67 prints "Armour of Brilliance"; Magia's card is "Armadura Brillante".
  it("Louen's armour is the Armour of Brilliance in the row and in both tags", () => {
    const louen = unitOf('bretonnia', 'br-louen-leoncoeur')
    const armour = getArmy('bretonnia')!.magicItems.find((i) => i.id === 'mi-shining-armour')!
    expect(armour.name).toBe('Armour of Brilliance')
    expect(armour.nameEs).toBe('Armadura Brillante')
    const tag = tagStarting(louen, 'Fixed magic items')
    expect(tag).toContain(armour.name)
    expect(RULE_PHRASE_ES[tag]).toBe(
      'Objetos mágicos fijos: Corona de Bretonia, Armadura Brillante (salvación 3+, -2 para impactar), Lion Lance, Tabard of Kings',
    )
  })

  // No Muertos p.91-92 prints "Carruaje de Arkhan" everywhere; "Carro" is never used for it.
  it("Arkhan's chariot is the Carruaje de Arkhan in the extra, the profile and the riding rule", () => {
    const arkhan = unitOf('undead', 'ud-arkhan-the-black')
    expect(arkhan.fixedExtras![0].nameEs).toBe('Carruaje de Arkhan')
    expect(arkhan.profiles!.find((p) => p.name === 'Chariot of Arkhan')!.nameEs).toBe('Carruaje de Arkhan')
    expect(RULE_PHRASE_ES[tagStarting(arkhan, 'Rides the Chariot of Arkhan')]).toBe(
      'Monta el Carruaje de Arkhan (vuela; construido sobre una Mantícora muerta)',
    )
  })

  // No Muertos p.92 and p.94 print the Spanish names; the locked rows are Fixed items.
  it('Krell and Settra tags say "Fixed magic items" and use the item names in both languages', () => {
    const krell = tagStarting(unitOf('undead', 'ud-krell'), 'Fixed magic items')
    expect(krell).toBe('Fixed magic items: Armour of the Defender +50, Black Axe of Krell +125')
    expect(RULE_PHRASE_ES[krell]).toBe('Objetos mágicos fijos: Armadura del Defensor +50, Hacha Negra de Krell +125')
    const settra = tagStarting(unitOf('undead', 'ud-settra'), 'Fixed magic items')
    expect(settra).toBe('Fixed magic items: Staff of Osiris +50, Crown of the Tomb King +75, Flail of Skulls +30')
    expect(RULE_PHRASE_ES[settra]).toBe(
      'Objetos mágicos fijos: Báculo de Osiris +50, Corona del Rey Funerario +75, Flagelo de Cráneos +30',
    )
    expect(getArmy('undead')!.magicItems.find((i) => i.id === 'mi-flail-of-skulls')!.name).toBe('Flail of Skulls')
  })
})

// OLD-68: the rule texts and classifications of special characters say what
// the printed army book says. Each case cites the page it was checked against.
describe('special-character rule texts match the book (OLD-68)', () => {
  const unitOf = (armyId: string, unitId: string) => getArmy(armyId)!.units.find((u) => u.id === unitId)!
  const tagStarting = (u: { specialRules?: string[] }, prefix: string) => (u.specialRules ?? []).find((r) => r.startsWith(prefix))!
  const rulesOf = (armyId: string, unitId: string) => unitOf(armyId, unitId).specialRules ?? []
  /** Pins the English tag and its Spanish phrase in one go. */
  const expectTag = (armyId: string, unitId: string, en: string, es: string) => {
    expect(rulesOf(armyId, unitId)).toContain(en)
    expect(RULE_PHRASE_ES[en]).toBe(es)
  }

  // Norsca p.20 (PDF 32): once per game, this turn and the next, one chosen unit per turn.
  it('Erik Redaxe: Invocation of Thor lasts two turns and strikes one unit each turn', () => {
    expectTag(
      'norse',
      'no-erik-redaxe',
      'Invocation of Thor — once per game, lasting this turn and the next: missile fire reduced to short range at -1 to hit; at the start of each of those turns lightning strikes D6 S4 hits on one chosen enemy unit (only magic armour saves); enemies within 12" fear Norse warriors',
      'Invocación de Thor — una vez por partida, dura este turno y el siguiente: los disparos quedan reducidos a corto alcance con -1 para impactar; al inicio de cada uno de esos turnos los rayos causan D6 impactos de F4 en una unidad enemiga elegida (sólo salva la armadura mágica); los enemigos a 12" tienen miedo de los guerreros nórdicos',
    )
  })

  // Elfos Silvanos p.76 (PDF 78) and p.61 (PDF 63): a character, and the sprites hit with S3.
  it('Durthu is a character: his points count against Characters, not Monsters', () => {
    const durthu = unitOf('wood-elves', 'we-durthu')
    expect(durthu.role).toBe('character')
    const army = getArmy('wood-elves')!
    const entries: RosterEntry[] = [{ id: 'd', unitId: 'we-durthu', size: 1, optionIds: [], magicItemIds: [] }]
    const byRole = pointsByRole(entries, army)
    expect(byRole.character).toBe(360)
    expect(byRole.monster).toBe(0)
    const caps = summarize({ id: 'r', name: 'durthu', armyId: 'wood-elves', pointsLimit: 1000, entries }, army).caps
    expect(caps.characters.points).toBe(360)
    expect(caps.monsters.points).toBe(0)
    // The book gives him neither magic items nor the General's post, so the
    // item picker and the General toggle stay off (isCharacter is not set).
    expect(durthu.isCharacter).toBeFalsy()
  })

  it('Durthu: the Swarm of Sprites hits with S3 and also strikes his close-combat foe', () => {
    expectTag(
      'wood-elves',
      'we-durthu',
      'Swarm of Sprites (auto-hitting 1D6 S3 missile attacks, 30cm; also strikes his close-combat foe)',
      'Enjambre de Duendes (1D6 impactos automáticos de F3 como proyectiles, 30cm; también ataca al enemigo con el que luche cuerpo a cuerpo)',
    )
  })

  // Elfos Silvanos p.74 (PDF 76): "Naieth la Vidente", a Battle Magic wizard, "Báculo de los Augurios".
  it('Naieth is la Vidente, casts Battle Magic only and carries the Báculo de los Augurios', () => {
    const naieth = unitOf('wood-elves', 'we-naieth')
    expect(naieth.name).toBe('Naieth the Prophetess')
    expect(naieth.nameEs).toBe('Naieth la Vidente')
    expect(naieth.lores).toEqual(['battle'])
    expectTag(
      'wood-elves',
      'we-naieth',
      'Staff of the Augurs (+30) — one extra magic card per turn',
      'Báculo de los Augurios (+30) — una carta de magia adicional por turno',
    )
  })

  // Altos Elfos p.92 (PDF 94): Tyrion's Dragon Armour saves on 1+ (3+ on foot), Malhandir only wears the barding.
  it("Tyrion's Dragon Armour of Aenarion saves on 1+, and Malhandir's barding says so", () => {
    expectTag(
      'high-elves',
      'he-tyrion',
      'Rides barded Malhandir (M12" WS4 S4 T3 W1 I5 A2 Ld7); Dragon Armour of Aenarion: 1+ save mounted (3+ on foot), no shield, 4+ special save if the armour save fails',
      'Monta a Malhandir con barda (M12" HA4 F4 R3 H1 I5 A2 L7); Armadura del Dragón de Aenarion: salvación de 1+ montado (3+ a pie), sin escudo, salvación especial de 4+ si falla la de armadura',
    )
    const malhandir = unitOf('high-elves', 'he-tyrion').profiles!.find((p) => p.name.startsWith('Malhandir'))!
    expect(malhandir.specialRules).toEqual(['Barding (Tyrion saves on 1+ when mounted)'])
    expect(RULE_PHRASE_ES['Barding (Tyrion saves on 1+ when mounted)']).toBe('Barda (Tyrion salva a 1+ montado)')
    // The long tag is a statline, not a glossary term, so no article attaches to it.
    expect(findRule(tagStarting(unitOf('high-elves', 'he-tyrion'), 'Rides barded Malhandir'))).toBeUndefined()
    // The character page's 75 stays (the Magia card's 70 is left alone).
    expect(entryPoints({ id: 'e', unitId: 'he-tyrion', size: 1, optionIds: ['items-on-top'], magicItemIds: [] }, getArmy('high-elves')!, [])).toBe(675)
  })

  // Altos Elfos p.82 (PDF 84): Alith Anar fights on foot and leads skirmishing infantry.
  it('Alith Anar is a skirmisher leader on foot, not fast cavalry', () => {
    expectTag(
      'high-elves',
      'he-alith-anar',
      'Skirmishers — a High Elf infantry unit he leads may skirmish; special deployment after the enemy has deployed (not for the unit he joins)',
      'Hostigadores — la unidad de infantería Alto Elfa que dirija puede hostigar; despliegue especial después de que el enemigo haya desplegado (no para el regimiento al que se une)',
    )
    expect(rulesOf('high-elves', 'he-alith-anar').join('|')).not.toMatch(/cavalry/i)
  })

  // Perros de Guerra p.64 (PDF 66): the only effect is rallying friendly fleeing units.
  it("Lucrezzia's Stunning Beauty only rallies friendly fleeing units within 6\"", () => {
    expectTag(
      'dogs-of-war',
      'dow-lucrezzia',
      'Stunning Beauty — any friendly fleeing unit within 6" of her at the start of her turn rallies immediately',
      'Belleza Deslumbrante — cualquier unidad amiga que huya a 6" o menos de ella al inicio de su turno se reagrupa inmediatamente',
    )
  })

  // Paladines del Caos p.34 (PDF 36): any character may be named his Señor; he follows the Chaos Spawn rules.
  it("Scyla's master is any character who has been named, and he leaves the field too", () => {
    expectTag(
      'chaos',
      'ch-scyla',
      'Lord of Scyla — one character is named his master; deploy within 15cm of him; if the master dies or leaves the field he follows the Chaos Spawn rules (same profile)',
      'Señor de Scyla — debe designarse a un personaje como su Señor; se despliega a 15 cm o menos de él; si su Señor muere o abandona el campo de batalla sigue las reglas de Engendros del Caos (con los mismos atributos)',
    )
  })

  // Skaven p.69 (PDF 71): Thanquol wears no armour and fights with a sword; Boneripper uses fangs and claws.
  it('Thanquol fights with a sword, and only Boneripper uses fangs and claws', () => {
    expectTag(
      'skaven',
      'sk-thanquol',
      'No armour; fights with a sword (Boneripper uses his fangs & claws)',
      'Sin armadura; lucha con una espada (Destripahuesos, con sus colmillos y garras)',
    )
  })

  // Orcos y Goblins p.92 (PDF 94): "una enorme Espada", not a magic one.
  it("Gorfang Rotgut's sword is a huge sword, not a magic one", () => {
    expectTag(
      'orcs-and-goblins',
      'og-gorfang',
      'Light armour, shield & a huge sword',
      'Armadura ligera, escudo y una enorme espada',
    )
  })

  // Lizardmen p.85 (PDF 87): Itzi-Bitzi carries exactly one magic item, the Piranha Blade.
  it('Itzi-Bitzi carries one magic item, the Piranha Blade', () => {
    expectTag(
      'lizardmen',
      'lz-itzi-bitzi',
      'Special character — Skink Hero; one magic item, always the Piranha Blade',
      'Personaje especial — Héroe Skink; un objeto mágico, siempre la Hoja Piraña',
    )
    expect(rulesOf('lizardmen', 'lz-itzi-bitzi').join('|')).not.toMatch(/no magic items/i)
  })

  // No Muertos p.87 (PDF 89): Vlad "normalmente lleva" the Anillo de los Carstein and the Espada de Energía Maldita.
  it("Vlad's item tag uses the pool's English names and the book's Spanish ones", () => {
    expectTag(
      'undead',
      'ud-vlad-von-carstein',
      'Magic items: Carstein Ring +50, Sword of Cursed Power +75',
      'Objetos mágicos: Anillo de los Carstein +50, Espada de Energía Maldita +75',
    )
    const pool = getArmy('undead')!.magicItems
    expect(pool.find((i) => i.id === 'mi-carstein-ring')!.name).toBe('Carstein Ring')
    expect(pool.find((i) => i.id === 'mi-sword-of-cursed-power')!.name).toBe('Sword of Cursed Power')
  })

  // No Muertos pp.87-88 (PDF 89-90): the three Carstein characters ride a Corcel Esquelético; "Pesadilla" is a later term.
  it('Vlad, Isabella and Manfred ride a Skeletal Steed, with the saved-roster id kept', () => {
    for (const id of ['ud-vlad-von-carstein', 'ud-isabella-von-carstein', 'ud-manfred-von-carstein']) {
      const u = unitOf('undead', id)
      expect(u.mounts, id).toHaveLength(1)
      const mount = u.mounts![0]
      expect(mount.id, `${id} mount id`).toBe('mount-nightmare')
      expect(mount.name).toBe('Skeletal Steed')
      expect(mount.nameEs).toBe('Corcel Esquelético')
      expect(mount.points).toBe(2)
      expect(u.specialRules, id).toContain('May ride a Skeletal Steed (+2)')
      expect(u.specialRules, id).not.toContain('May ride a Nightmare (+2)')
    }
    expect(RULE_PHRASE_ES['May ride a Skeletal Steed (+2)']).toBe('Puede montar un Corcel Esquelético (+2)')
    expect(RULE_PHRASE_ES['May ride a Nightmare (+2)']).toBeUndefined()
    // A roster saved with the old id keeps its price.
    const entry: RosterEntry = { id: 'e', unitId: 'ud-vlad-von-carstein', size: 1, optionIds: [], mountId: 'mount-nightmare', magicItemIds: [] }
    expect(entryPoints(entry, getArmy('undead')!, [])).toBe(377)
  })

  // OLD-73: pp.79-80 give the generic vampires the same Corcel Esquelético.
  it('the generic Undead vampires ride the Skeletal Steed too, under the same saved-roster id', () => {
    const mounts = unitOf('undead', 'ud-vampire').mounts!
    expect(mounts[0].id).toBe('mount-nightmare')
    expect(mounts[0].name).toBe('Skeletal Steed')
  })

  // Skaven pp.71-72 (PDF 73-74): the Storm Daemon is a two-handed magic weapon, so Ikit may carry no other.
  it('the Storm Daemon is a magic weapon named Tormenta Demoníaca, and it blocks a second weapon', () => {
    const army = getArmy('skaven')!
    const storm = army.magicItems.find((i) => i.id === 'mi-daemonic-storm')!
    expect(storm.category).toBe('weapon')
    expect(storm.nameEs).toBe('Tormenta Demoníaca')
    const base: RosterEntry = { id: 'e', unitId: 'sk-ikit-claw', size: 1, optionIds: [], magicItemIds: [], isGeneral: true }
    const rosterOf = (magicItemIds: string[]): Roster => ({
      id: 'r', name: 'ikit', armyId: 'skaven', pointsLimit: 1000, entries: [{ ...base, magicItemIds }],
    })
    const clash = (ids: string[]) => validateRoster(rosterOf(ids), army, 'en').filter((v) => v.rule === 'magic-items-category')
    expect(clash([])).toHaveLength(0)
    expect(clash(['mi-cruel-sword'])).toHaveLength(1)
    // His fixed Storm Daemon alone keeps the price (340).
    expect(entryPoints(base, army, [])).toBe(340)
  })
})

// OLD-69 — the magic-item limits a character's own page sets. Each row is the
// allowance the page prints and the free picks left once his fixed items and
// runic items are counted; `allowed` is the page's allow-list ([] = nothing but
// his own items, undefined = a free choice). Pages in CITATIONS.md.
describe('special characters carry what their page allows (OLD-69)', () => {
  type Row = { army: string; id: string; page: string; slots: number; free: number; allowed?: string[] }
  const rows: Row[] = [
    { army: 'skaven', id: 'sk-skrolk', page: 'Skaven p.70', slots: 3, free: 1 },
    { army: 'skaven', id: 'sk-snitch', page: 'Skaven p.73', slots: 3, free: 1 },
    { army: 'skaven', id: 'sk-queek', page: 'Skaven p.74', slots: 4, free: 2 },
    { army: 'skaven', id: 'sk-throt', page: 'Skaven p.72', slots: 2, free: 1 },
    { army: 'skaven', id: 'sk-verminlord', page: 'Skaven p.62', slots: 0, free: 0, allowed: [] },
    { army: 'dwarfs', id: 'dw-kragg-the-grim', page: 'Enanos p.84, p.92', slots: 3, free: 0 },
    { army: 'dwarfs', id: 'dw-king-kazador', page: 'Enanos p.90', slots: 3, free: 0 },
    { army: 'dwarfs', id: 'dw-ungrim-ironfist', page: 'Enanos p.91', slots: 3, free: 0 },
    { army: 'dwarfs', id: 'dw-josef-bugman', page: 'Enanos p.95', slots: 2, free: 0 },
    { army: 'dwarfs', id: 'dw-burlok-damminson', page: 'Enanos p.96', slots: 2, free: 0 },
    { army: 'dwarfs', id: 'dw-gotrek', page: 'Enanos p.94', slots: 1, free: 0, allowed: [] },
    { army: 'dwarfs', id: 'dw-felix', page: 'Enanos p.94', slots: 1, free: 0, allowed: [] },
    { army: 'dwarfs', id: 'dw-runesmith', page: 'Enanos p.84', slots: 3, free: 3 },
    { army: 'dwarfs', id: 'dw-master-runesmith', page: 'Enanos p.84', slots: 3, free: 3 },
    { army: 'dwarfs', id: 'dw-rune-lord', page: 'Enanos p.84', slots: 3, free: 3 },
    { army: 'empire', id: 'emp-boris-todbringer', page: 'Imperio p.72', slots: 2, free: 0, allowed: [] },
    { army: 'empire', id: 'emp-aldebrand-ludenhof', page: 'Imperio p.72', slots: 1, free: 0, allowed: [] },
    { army: 'empire', id: 'emp-valmir-von-raukov', page: 'Imperio p.73', slots: 2, free: 0, allowed: [] },
    { army: 'empire', id: 'emp-marius-leitdorf', page: 'Imperio p.73', slots: 1, free: 0, allowed: [] },
    { army: 'empire', id: 'emp-ludwig', page: 'Imperio p.69', slots: 1, free: 1, allowed: ['mi-sword-of-justice'] },
    { army: 'dogs-of-war', id: 'dow-mydas', page: 'Mercenarios p.65', slots: 0, free: 0, allowed: [] },
    { army: 'chaos', id: 'ch-mordrek', page: 'Paladines del Caos p.21', slots: 2, free: 0, allowed: [] },
    { army: 'chaos', id: 'ch-arbaal', page: 'Paladines del Caos p.29', slots: 0, free: 0, allowed: [] },
    { army: 'chaos', id: 'ch-egrimm', page: 'Paladines del Caos p.33', slots: 0, free: 0, allowed: [] },
    { army: 'chaos', id: 'ch-khazrak', page: 'Paladines del Caos p.43', slots: 0, free: 0, allowed: [] },
    { army: 'high-elves', id: 'he-alith-anar', page: 'Altos Elfos p.82', slots: 0, free: 0, allowed: [] },
    { army: 'high-elves', id: 'he-alarielle', page: 'Altos Elfos p.87', slots: 0, free: 0, allowed: [] },
    { army: 'lizardmen', id: 'lz-itzi-bitzi', page: 'Lizardmen p.85', slots: 0, free: 0, allowed: [] },
    { army: 'lizardmen', id: 'lz-lord-mazdamundi', page: 'Lizardmen p.79', slots: 0, free: 0, allowed: [] },
  ]
  it.each(rows)('$id: $slots items, $free free ($page)', ({ army: armyId, id, slots, free, allowed }) => {
    const army = getArmy(armyId)!
    const unit = army.units.find((u) => u.id === id)!
    const bare: RosterEntry = { id: 'e', unitId: id, size: 1, optionIds: [], magicItemIds: [] }
    expect(magicItemAllowance(bare, unit)).toBe(slots)
    expect(slots - usedMagicItemSlots(bare, unit, army)).toBe(free)
    expect(unit.allowedMagicItems).toEqual(allowed)
  })

  it('a BSB Ludwig still has one slot (the BSB adds no item)', () => {
    const empire = getArmy('empire')!
    const ludwig = empire.units.find((u) => u.id === 'emp-ludwig')!
    expect(magicItemAllowance({ id: 'e', unitId: 'emp-ludwig', size: 1, optionIds: [], magicItemIds: [], isBSB: true }, ludwig)).toBe(1)
  })

  // Enanos p.24 and p.80: a rune group is one runic item, a magic item.
  it('every Dwarf special character rune group is a magic item', () => {
    const dwarfs = getArmy('dwarfs')!
    const groups = dwarfs.units.flatMap((u) => (u.fixedExtras ?? []).map((x) => [u.id, x] as const))
    expect(groups.length).toBe(12)
    for (const [uid, x] of groups) expect(x.magicItem, `${uid}/${x.id}`).toBe(true)
    // Nothing outside the Dwarfs is a runic item.
    for (const a of ARMIES.filter((a) => a.id !== 'dwarfs')) {
      for (const u of a.units) {
        for (const x of u.fixedExtras ?? []) expect(x.magicItem, `${u.id}/${x.id}`).toBeUndefined()
      }
    }
  })

  // Enanos p.90-92 and p.96: the master runes each rune group bears.
  it('the master runes on the special characters join army uniqueness, and are master runes', () => {
    const dwarfs = getArmy('dwarfs')!
    const runes = (uid: string) =>
      Object.fromEntries(
        (dwarfs.units.find((u) => u.id === uid)!.fixedExtras ?? [])
          .filter((x) => x.uniqueItemIds)
          .map((x) => [x.id, x.uniqueItemIds]),
      )
    expect(runes('dw-king-kazador')).toEqual({
      'weapon-runes': ['mi-master-rune-of-death'],
      'defence-runes': ['mi-master-rune-of-adamant'],
      'talismanic-runes': ['mi-master-rune-of-dread'],
    })
    expect(runes('dw-ungrim-ironfist')).toEqual({ 'talismanic-runes': ['mi-master-rune-of-spite'] })
    expect(runes('dw-kragg-the-grim')).toEqual({ 'defence-runes': ['mi-master-rune-of-adamant'] })
    expect(runes('dw-burlok-damminson')).toEqual({ 'weapon-runes': ['mi-master-rune-of-swiftness'] })
    expect(runes('dw-josef-bugman')).toEqual({})
    for (const a of ARMIES) {
      for (const u of a.units) {
        for (const x of u.fixedExtras ?? []) {
          for (const id of x.uniqueItemIds ?? []) expect(id, `${u.id}/${x.id}`).toMatch(/^mi-master-rune-of-/)
        }
      }
    }
  })
})

// OLD-71: costs the special characters' pages charge to a unit or to an option,
// modelled as variant regiments (with a dependency or a cap) or as flat options.
describe('special characters charge their unit and option costs (OLD-71)', () => {
  const entry = (unitId: string, extra: Partial<RosterEntry> = {}): RosterEntry => ({
    id: `e-${unitId}-${extra.size ?? 1}`, unitId, size: 1, optionIds: [], magicItemIds: [], ...extra,
  })
  const selectionFindings = (armyId: string, entries: RosterEntry[]) => {
    const roster: Roster = { id: 'r', name: 'r', armyId, pointsLimit: 0, entries }
    return validateRoster(roster, getArmy(armyId)!, 'en')
      .filter((v) => ['unit-requires', 'unit-group-max', 'unit-max'].includes(v.rule))
  }
  const unitOf = (armyId: string, id: string) => getArmy(armyId)!.units.find((u) => u.id === id)!

  // Paladines del Caos printed p.42: Khazrak's host "ha de incluir como mínimo una unidad de
  // Mastines del Caos, cuyo valor en puntos será de 10 puntos por miniatura". Owner decision: one
  // such unit, only with Khazrak; ordinary Beastman-host hounds stay at 12.
  describe("Khazrak's Chaos Hounds", () => {
    it('are a 0-1 regiment at 10 points a model, without a command group', () => {
      const u = unitOf('chaos', 'ch-khazrak-hounds')
      expect(u.role).toBe('regiment')
      expect(u.pointsPerModel).toBe(10)
      expect(u.minSize).toBe(5)
      expect(u.max).toBe(1)
      expect(u.noCommand).toBe(true)
      expect(u.statLine).toEqual(unitOf('chaos', 'ch-beast-hounds').statLine)
      expect(entryPoints(entry('ch-khazrak-hounds', { size: 5 }), getArmy('chaos')!, [])).toBe(50)
    })

    it('leave the ordinary hound units at 12', () => {
      expect(unitOf('chaos', 'ch-beast-hounds').pointsPerModel).toBe(12)
      expect(unitOf('chaos', 'ch-hounds').pointsPerModel).toBe(12)
    })

    it('count toward Regiments, Khazrak toward Characters', () => {
      const byRole = pointsByRole([entry('ch-khazrak'), entry('ch-khazrak-hounds', { size: 8 })], getArmy('chaos')!)
      expect(byRole.regiment).toBe(80)
      expect(byRole.character).toBe(240)
    })

    it('need Khazrak, and Khazrak needs them', () => {
      expect(selectionFindings('chaos', [entry('ch-khazrak-hounds', { size: 5 })]).map((v) => v.rule)).toEqual(['unit-requires'])
      expect(selectionFindings('chaos', [entry('ch-khazrak')]).map((v) => v.rule)).toEqual(['unit-requires'])
      expect(selectionFindings('chaos', [entry('ch-khazrak'), entry('ch-khazrak-hounds', { size: 5 })])).toEqual([])
    })

    it('are capped at one unit', () => {
      const two = [entry('ch-khazrak'), entry('ch-khazrak-hounds', { size: 5 }), { ...entry('ch-khazrak-hounds', { size: 6 }) }]
      expect(selectionFindings('chaos', two).map((v) => v.rule)).toEqual(['unit-max'])
    })
  })

  // Paladines del Caos printed p.17: with Archaon, one regiment of Chaos Warriors or Chaos
  // Knights of his host may be the Swords of Chaos, "+2 puntos por miniatura si es un Guerrero
  // del Caos, y +4 puntos por miniatura si es un Caballero del Caos".
  describe("Archaon's Swords of Chaos", () => {
    it.each([
      ['ch-swords-of-chaos-warriors', 'ch-warriors', 26],
      ['ch-swords-of-chaos-knights', 'ch-knights', 70],
    ])('%s costs %s + the page surcharge (%d a model), with the same kit', (id, base, ppm) => {
      const u = unitOf('chaos', id)
      const b = unitOf('chaos', base)
      expect(u.role).toBe('regiment')
      expect(u.pointsPerModel).toBe(ppm)
      expect(u.minSize).toBe(b.minSize)
      expect(u.statLine).toEqual(b.statLine)
      expect(u.mount).toEqual(b.mount)
      expect((u.options ?? []).map((o) => [o.id, o.pointsPerModel])).toEqual((b.options ?? []).map((o) => [o.id, o.pointsPerModel]))
      expect(u.magicStandard).toBe(true)
    })

    it('price per model, equipment and command group included, in Regiments', () => {
      const chaos = getArmy('chaos')!
      expect(entryPoints(entry('ch-swords-of-chaos-warriors', { size: 10 }), chaos, [])).toBe(260)
      // (26 + Chaos armour 7) x 10 + a standard at one equipped model (p.103: no extra points).
      expect(entryPoints(entry('ch-swords-of-chaos-warriors', { size: 10, optionIds: ['chaos-armour', 'standard'] }), chaos, [])).toBe(363)
      expect(entryPoints(entry('ch-swords-of-chaos-knights', { size: 5 }), chaos, [])).toBe(350)
      const byRole = pointsByRole([entry('ch-archaon'), entry('ch-swords-of-chaos-knights', { size: 5 })], chaos)
      expect(byRole.regiment).toBe(350)
      expect(byRole.character).toBe(630)
    })

    it('need Archaon', () => {
      expect(selectionFindings('chaos', [entry('ch-swords-of-chaos-warriors', { size: 10 })]).map((v) => v.rule)).toEqual(['unit-requires'])
      expect(selectionFindings('chaos', [entry('ch-swords-of-chaos-knights', { size: 5 })]).map((v) => v.rule)).toEqual(['unit-requires'])
      expect(selectionFindings('chaos', [entry('ch-archaon'), entry('ch-swords-of-chaos-knights', { size: 5 })])).toEqual([])
    })

    it('are one regiment, Warriors or Knights', () => {
      const both = [entry('ch-archaon'), entry('ch-swords-of-chaos-warriors', { size: 10 }), entry('ch-swords-of-chaos-knights', { size: 5 })]
      expect(selectionFindings('chaos', both).map((v) => v.rule)).toEqual(['unit-group-max'])
    })

    it('leave the ordinary Warriors and Knights at 24 and 66', () => {
      expect(unitOf('chaos', 'ch-warriors').pointsPerModel).toBe(24)
      expect(unitOf('chaos', 'ch-knights').pointsPerModel).toBe(66)
    })
  })

  // Bretonnia printed p.71: Bertrand, 83 points, "+1 extra point per Bowman in the regiment";
  // "the cost of the extra Bowmen is paid for from the allowance for regiments". The Bowmen of
  // Bergerac "never wear armour" and have a standard bearer and musician "in the normal way".
  describe('the Bowmen of Bergerac', () => {
    it('are a 0-1 Bowmen regiment at 8 + 1 points a model, with no armour option', () => {
      const u = unitOf('bretonnia', 'br-bowmen-of-bergerac')
      const b = unitOf('bretonnia', 'br-bowmen')
      expect(b.pointsPerModel).toBe(8)
      expect(u.role).toBe('regiment')
      expect(u.pointsPerModel).toBe(9)
      expect(u.max).toBe(1)
      expect(u.minSize).toBe(b.minSize)
      expect(u.statLine).toEqual(b.statLine)
      expect((u.options ?? []).map((o) => o.id)).toEqual(['standard', 'musician'])
    })

    it('pay the +1 from Regiments, Bertrand stays 83 in Characters', () => {
      const bret = getArmy('bretonnia')!
      expect(entryPoints(entry('br-bowmen-of-bergerac', { size: 10 }), bret, [])).toBe(90)
      expect(entryPoints(entry('br-bowmen-of-bergerac', { size: 10, optionIds: ['standard'] }), bret, [])).toBe(108)
      const byRole = pointsByRole([entry('br-bertrand'), entry('br-bowmen-of-bergerac', { size: 10 })], bret)
      expect(byRole.regiment).toBe(90)
      expect(byRole.character).toBe(83)
    })

    it('need Bertrand, and Bertrand needs them', () => {
      expect(selectionFindings('bretonnia', [entry('br-bowmen-of-bergerac', { size: 10 })]).map((v) => v.rule)).toEqual(['unit-requires'])
      expect(selectionFindings('bretonnia', [entry('br-bertrand')])).toEqual([])
      expect(unitOf('bretonnia', 'br-bertrand').leads).toEqual(['br-bowmen-of-bergerac'])
      expect(selectionFindings('bretonnia', [entry('br-bertrand'), entry('br-bowmen-of-bergerac', { size: 10 })])).toEqual([])
    })
  })

  // Enanos printed p.83: if the General is the High King he may ride the Throne of Power with
  // four bearers, "El valor en puntos total del Trono y sus porteadores es de 140 puntos".
  it('the Dwarf General may buy the Throne of Power for 140, as Thorgrim does', () => {
    const dwarfs = getArmy('dwarfs')!
    const throne = (unitOf('dwarfs', 'dw-general').options ?? []).find((o) => o.id === 'throne-of-power')!
    expect(throne).toMatchObject({ name: 'Throne of Power', pointsPerModel: 140, flat: true })
    expect(throne.description).toMatch(/High King/)
    expect(throne.descEs).toMatch(/Alto Rey/)
    expect(entryPoints(entry('dw-general'), dwarfs, [])).toBe(160)
    expect(entryPoints(entry('dw-general', { optionIds: ['throne-of-power'] }), dwarfs, [])).toBe(300)
  })

  // Mercenarios printed p.28: Money Lender "+25 points"; "between 5 and 20 bodyguards ... Each
  // bodyguard costs 12 points ... shields at an additional cost of +1 point per model ... a
  // regimental standard bearer and/or musician, each costing double the points of a normal
  // trooper". Owner decision: they count toward Characters, on Mydas's pattern.
  describe("the Paymaster's Money Lender and bodyguards", () => {
    const dow = () => getArmy('dogs-of-war')!
    const opt = (id: string) => (unitOf('dogs-of-war', 'dow-paymaster').options ?? []).find((o) => o.id === id)

    it('are priced options of the Paymaster', () => {
      expect(opt('money-lender')).toMatchObject({ pointsPerModel: 25, flat: true })
      expect(opt('bodyguard')).toMatchObject({ pointsPerModel: 60, flat: true })
      expect(opt('extra-bodyguards')).toMatchObject({ pointsPerModel: 12, counted: true, maxCount: 15 })
      expect(opt('bodyguard-shields')).toMatchObject({ pointsPerModel: 1, counted: true, maxCount: 20 })
      // OLD-73: "each costing double the points of a normal trooper" (12, or 13 shielded).
      for (const id of ['bodyguard-standard', 'bodyguard-musician']) {
        expect(opt(id)).toMatchObject({ flat: true, requiresOptionId: 'bodyguard', timesTrooperCost: { multiplier: 2, points: 12, withOptionId: 'bodyguard-shields' } })
      }
    })

    it.each<[string[], number, Record<string, number>?]>([
      [[], 125],
      [['money-lender'], 150],
      [['bodyguard'], 185],
      [['bodyguard'], 365, { 'extra-bodyguards': 15 }],
      [['bodyguard'], 190, { 'bodyguard-shields': 5 }],
      [['bodyguard', 'bodyguard-standard', 'bodyguard-musician'], 233],
      [['bodyguard', 'bodyguard-standard', 'bodyguard-musician'], 242, { 'bodyguard-shields': 5 }],
      [['money-lender', 'bodyguard', 'bodyguard-standard', 'bodyguard-musician'], 462, { 'extra-bodyguards': 15, 'bodyguard-shields': 20 }],
    ])('with %j costs %d (counts %j)', (optionIds, expected, optionCounts) => {
      expect(entryPoints(entry('dow-paymaster', { optionIds, optionCounts }), dow(), [])).toBe(expected)
    })

    it('count toward Characters', () => {
      const byRole = pointsByRole([entry('dow-paymaster', { optionIds: ['money-lender', 'bodyguard'] })], dow())
      expect(byRole.character).toBe(210)
      expect(byRole.regiment).toBe(0)
    })
  })
})

// OLD-71: the page requirements a special character carries. Archaon must be
// the General (Paladines del Caos p.16); Imrik always rides a dragon (Altos
// Elfos p.94). Owner decisions: Mazdamundi stays optional as General, and
// Grom's chariot stays a fixed extra, so neither carries a flag. OLD-73 adds Gorthor
// ("siempre será el General", p.44) and Keorl (Norsca PDF 34) by owner decision; Ikit Claw
// and Manfred von Carstein stay optional.
describe('special characters bound by their page (OLD-71)', () => {
  const flagged = (flag: 'mustBeGeneral' | 'mountRequired') =>
    ARMIES.flatMap((a) => a.units.filter((u) => u[flag]).map((u) => u.id))

  it('only Archaon, Gorthor and Keorl must be the General', () => {
    expect([...flagged('mustBeGeneral')].sort()).toEqual(['ch-archaon', 'ch-gorthor', 'no-keorl-thunderhand'])
  })

  it('only Imrik, Egrimm and the Hobgoblin Hero must ride a mount: Imrik one of three dragons, Egrimm Baudros', () => {
    expect([...flagged('mountRequired')].sort()).toEqual(['cd-hobgoblin-hero', 'ch-egrimm', 'he-imrik'])
    const egrimm = getArmy('chaos')!.units.find((u) => u.id === 'ch-egrimm')!
    expect(egrimm.mounts!.map((m) => [m.id, m.points])).toEqual([['mount-baudros', 625]])
    const imrik = getArmy('high-elves')!.units.find((u) => u.id === 'he-imrik')!
    expect(imrik.mounts!.map((m) => [m.id, m.points])).toEqual([
      ['mount-dragon', 450], ['mount-great-dragon', 600], ['mount-emperor-dragon', 750],
    ])
  })
})

// Reino del Caos prints its own command-group prices for several regiments, which
// the default (double an equipped rank-and-file model) would get wrong.
describe('Reino del Caos: standard bearer and musician prices match the army list', () => {
  const chaos = getArmy('chaos')!
  const commandCost = (unitId: string, optionIds: string[] = []) => {
    const unit = chaos.units.find((u) => u.id === unitId)!
    const each = ['standard', 'musician'].map((id) => unitOptionCost(unit, unit.options!.find((o) => o.id === id)!, optionIds))
    expect(each[0], `${unitId}: bearer and musician cost the same`).toBe(each[1])
    return each[0]
  }

  // p.103: Warriors and Knights pay "el mismo valor en puntos que un guerrero normal, no debe
  // invertirse ningún punto adicional". Archaon's Swords of Chaos (Paladines p.17) are the same
  // regiments at +2 / +4 a model.
  it.each([
    ['ch-warriors', [], 24],
    ['ch-warriors', ['chaos-armour', 'shield'], 32],
    ['ch-knights', [], 66],
    ['ch-knights', ['chaos-armour'], 80],
    ['ch-swords-of-chaos-warriors', ['chaos-armour'], 33],
    ['ch-swords-of-chaos-knights', [], 70],
  ])('%s %j: one equipped model, nothing extra (%d)', (id, optionIds, cost) => {
    expect(commandCost(id, optionIds)).toBe(cost)
  })

  // pp.104-110: the Marauder, Ogre and Beastman lists price them "por el doble".
  it.each([
    ['ch-marauders', ['light-armour', 'shield'], 30],
    // The OLD-76 officer is bought per entry, so he leaves the model price alone.
    ['ch-marauders', ['light-armour', 'shield', 'officer', 'officer-chaos-armour'], 30],
    ['ch-marauder-horsemen', ['flail'], 66],
    ['ch-ogres', ['heavy-armour'], 86],
    ['ch-gors', ['shield'], 22],
    ['ch-ungors', ['spear'], 10],
    ['ch-bestigors', [], 36],
    ['ch-minotaurs', ['two-hand'], 88],
  ])('%s %j: double an equipped model (%d)', (id, optionIds, cost) => {
    expect(commandCost(id, optionIds)).toBe(cost)
  })

  // pp.114-117: the daemon lists print a fixed price. Mounted, it is the price on foot plus
  // the mount once: Compañía Infernal 110 (40 + 70), Plague Riders 135 (60 + 75), mounted
  // Daemonettes 95 (70 + 25). The mounted units are entries of their own (OLD-77).
  it.each([
    ['ch-bloodletters', [], 40],
    ['ch-bloodletters-juggernaut', [], 110],
    ['ch-plaguebearers', [], 60],
    ['ch-pink-horrors', [], 70],
    ['ch-daemonettes', [], 70],
    ['ch-plague-riders', [], 135],
    ['ch-mounted-daemonettes', [], 95],
  ])('%s %j: the printed price (%d)', (id, optionIds, cost) => {
    expect(commandCost(id, optionIds)).toBe(cost)
  })
})

// Reino del Caos p.118: "Los monstruos que forman regimientos son las Arpías, los Trolls del Caos,
// los Ogros Dragón, los Enjambres y los Engendros del Caos". Trolls (p.118) and Dragon Ogres
// (p.119) form units of any size, take a standard bearer and musician "por el doble del valor en
// puntos" of one model, and stay in the Monsters allowance.
describe('Reino del Caos pp.118-119: Chaos Trolls and Dragon Ogres form units', () => {
  const chaos = getArmy('chaos')!
  const entry = (unitId: string, size: number, optionIds: string[] = []): RosterEntry => ({
    id: `e-${unitId}`, unitId, size, optionIds, magicItemIds: [],
  })

  it.each([
    ['ch-chaos-trolls', ['two-hand'], 67],
    ['ch-dragon-ogres', ['light-armour', 'add-hand-weapon'], 90],
  ])('%s: a unit of 3 with %j and a standard bearer costs 3 + 2 equipped models (%d each)', (id, optionIds, model) => {
    const e = entry(id, 3, [...optionIds, 'standard'])
    expect(entryPoints(e, chaos, [])).toBe(5 * model)
    expect(pointsByRole([e], chaos).monster).toBe(5 * model)
    expect(pointsByRole([e], chaos).regiment).toBe(0)
  })

  it('both offer a musician too, and an old single-model entry keeps its price', () => {
    for (const id of ['ch-chaos-trolls', 'ch-dragon-ogres']) {
      const unit = chaos.units.find((u) => u.id === id)!
      expect((unit.options ?? []).map((o) => o.id)).toEqual(expect.arrayContaining(['standard', 'musician']))
      expect(entryPoints(entry(id, 1), chaos, [])).toBe(unit.pointsPerModel)
    }
  })

  it('Dragon Ogres may carry a magic standard (p.119), Trolls may not (p.118)', () => {
    expect(chaos.units.find((u) => u.id === 'ch-dragon-ogres')!.magicStandard).toBe(true)
    expect(chaos.units.find((u) => u.id === 'ch-chaos-trolls')!.magicStandard).toBeUndefined()
  })
})

// OLD-83: Reino del Caos prints the Harpies (p.118) and the Swarms (p.119) in the Grey
// Infernal section, among "los monstruos que forman regimientos", so they spend the
// Monsters allowance as the Trolls and Dragon Ogres do. Neither may have a standard
// bearer or a musician: "no pueden tener Paladines Regimentales, Portaestandartes o
// Músicos" (Harpies), "nunca poseen Paladines regimentales, portaestandartes o músicos"
// (Swarms).
describe('OLD-83: Harpies and Swarms are Grey Infernal monsters that form units', () => {
  const chaos = getArmy('chaos')!
  const unit = (id: string) => chaos.units.find((u) => u.id === id)!
  const entry = (unitId: string, size: number): RosterEntry => ({ id: `e-${unitId}`, unitId, size, optionIds: [], magicItemIds: [] })

  it.each([
    ['ch-harpies', 5, 15],
    ['ch-swarms', 2, 100],
  ])('%s: %d models count toward Monsters at %d each, not Regiments', (id, size, each) => {
    expect(unit(id).role).toBe('monster')
    expect(unit(id).formsUnits).toBe(true)
    const e = entry(id, size)
    expect(entryPoints(e, chaos, [])).toBe(size * each)
    expect(pointsByRole([e], chaos).monster).toBe(size * each)
    expect(pointsByRole([e], chaos).regiment).toBe(0)
  })

  it('keep their unit sizes and get no command group', () => {
    expect(unit('ch-harpies').minSize).toBe(5) // "por lo menos 5 miniaturas"
    expect(unit('ch-swarms').minSize).toBe(1) // "una o más peanas"
    for (const id of ['ch-harpies', 'ch-swarms']) {
      expect(unit(id).noCommand).toBe(true)
      expect((unit(id).options ?? []).map((o) => o.id)).not.toContain('standard')
    }
  })
})

// OLD-83: Reino del Caos p.119 offers Dragon Ogres "Armas a Dos Manos (+2 punto por
// miniatura), o un arma de mano adicional (+1 punto por miniatura)", one or the other,
// and light armour on top of either.
describe('OLD-83: a Dragon Ogre takes a two-handed weapon or an extra hand weapon, not both', () => {
  const chaos = getArmy('chaos')!
  const roster = (optionIds: string[]): Roster => ({
    id: 'r', name: 'Dragon Ogres', armyId: 'chaos', pointsLimit: 3000,
    entries: [{ id: 'ogres', unitId: 'ch-dragon-ogres', size: 3, optionIds, magicItemIds: [] }],
  })
  const clashes = (optionIds: string[], lang: 'en' | 'es' = 'en') =>
    validateRoster(roster(optionIds), chaos, lang).filter((v) => v.rule === 'options-exclusive-group')

  it('accepts either weapon with light armour', () => {
    expect(clashes(['two-hand', 'light-armour'])).toEqual([])
    expect(clashes(['add-hand-weapon', 'light-armour'])).toEqual([])
  })

  it('flags both weapons together, in both languages', () => {
    const both = clashes(['two-hand', 'add-hand-weapon', 'light-armour'])
    expect(both).toHaveLength(1)
    expect(both[0].entryId).toBe('ogres')
    expect(both[0].message).toBe('Dragon Ogres: a model may carry only one extra weapon (carries 2).')
    expect(clashes(['two-hand', 'add-hand-weapon'], 'es')[0].message).toBe(
      'Ogros Dragón: una miniatura sólo puede portar un arma extra (lleva 2).',
    )
  })
})

// OLD-82: Reino del Caos offers these characters one extra weapon from a list joined by "o":
// "un arma de mano adicional (+1 punto), Arma a Dos Manos (+2 puntos), Alabarda (+2 puntos),
// Lanza (+1 punto), Flagelo (+1 punto), o Lanza de Caballería (+2 puntos) en el caso que se
// trate de una miniatura a caballo" (pp.100-102). The Beastmen's list ends at the flail
// (pp.106, 110). The units and the chariot crews choose from shorter lists, also joined by
// "o" (pp.103-105, 108-110).
describe('OLD-82: Chaos and Beastman characters, units and chariot crews take one extra weapon', () => {
  const chaos = getArmy('chaos')!
  const BEAST_WEAPONS = ['add-hand-weapon', 'two-hand', 'halberd', 'spear', 'flail']
  const CHAOS_WEAPONS = [...BEAST_WEAPONS, 'cav-lance']
  const WARRIOR_WEAPONS = ['two-hand', 'halberd', 'add-hand-weapon']
  const CREW_WEAPONS = ['two-hand', 'flail', 'halberd']
  const ONE_OF: [string, string[]][] = [
    ['ch-lord', CHAOS_WEAPONS],
    ['ch-hero', CHAOS_WEAPONS],
    ['ch-champion', CHAOS_WEAPONS],
    ['ch-battle-standard', CHAOS_WEAPONS],
    ['ch-sorcerer', CHAOS_WEAPONS],
    ['ch-beastlord', BEAST_WEAPONS],
    ['ch-beast-chieftain', BEAST_WEAPONS],
    ['ch-beast-hound-keeper', BEAST_WEAPONS],
    ['ch-warriors', WARRIOR_WEAPONS], // p.103
    ['ch-swords-of-chaos-warriors', WARRIOR_WEAPONS], // Chaos Warriors at +2 (Paladines p.17)
    ['ch-marauders', ['two-hand', 'flail', 'add-hand-weapon']], // p.104
    ['ch-ogres', WARRIOR_WEAPONS], // p.105
    ['ch-gors', WARRIOR_WEAPONS], // p.108
    ['ch-minotaurs', ['two-hand', 'add-hand-weapon']], // p.110
    ['ch-dragon-ogres', ['two-hand', 'add-hand-weapon']], // p.119, OLD-83
    ['ch-chariot', CREW_WEAPONS], // p.104
    ['ch-marauder-chariot', CREW_WEAPONS], // p.104
    ['ch-beast-chariot', ['two-hand', 'halberd']], // p.109
  ]
  const clashes = (unitId: string, optionIds: string[], lang: 'en' | 'es' = 'en', mountId?: string) => {
    const size = chaos.units.find((u) => u.id === unitId)!.minSize ?? 1
    const roster: Roster = {
      id: 'r', name: 'One weapon', armyId: 'chaos', pointsLimit: 3000,
      entries: [{ id: 'entry', unitId, size, mountId, optionIds, magicItemIds: [] }],
    }
    return validateRoster(roster, chaos, lang).filter((v) => v.rule === 'options-exclusive-group')
  }

  it('covers every Chaos entry that offers two or more weapons', () => {
    const weaponsOf = (u: UnitProfile) => (u.options ?? []).map((o) => o.id).filter((id) => CHAOS_WEAPONS.includes(id))
    const offered = chaos.units.map((u) => [u.id, weaponsOf(u).sort()] as const).filter(([, w]) => w.length > 1)
    expect(Object.fromEntries(offered)).toEqual(Object.fromEntries(ONE_OF.map(([id, w]) => [id, [...w].sort()])))
  })

  it.each(ONE_OF)('%s: any one of the weapons is fine, any two are flagged', (id, weapons) => {
    for (const [i, first] of weapons.entries()) {
      expect(clashes(id, [first]), first).toEqual([])
      for (const second of weapons.slice(i + 1)) {
        expect(clashes(id, [first, second]).map((v) => v.entryId), `${first} + ${second}`).toEqual(['entry'])
      }
    }
  })

  it('leaves shield and armour free next to the weapon', () => {
    expect(clashes('ch-lord', ['halberd', 'shield', 'chaos-armour', 'mark-khorne'])).toEqual([])
    expect(clashes('ch-beastlord', ['flail', 'shield', 'heavy-armour'])).toEqual([])
    expect(clashes('ch-warriors', ['halberd', 'shield', 'chaos-armour'])).toEqual([])
    expect(clashes('ch-marauders', ['flail', 'shield', 'light-armour', 'officer', 'officer-chaos-armour'])).toEqual([])
    expect(clashes('ch-chariot', ['halberd', 'shield', 'chaos-armour', 'scythed-wheels'])).toEqual([])
  })

  it('counts the cavalry lance of a mounted character in the same choice', () => {
    expect(clashes('ch-hero', ['cav-lance', 'shield'], 'en', 'mount-chaos-steed')).toEqual([])
    expect(clashes('ch-hero', ['cav-lance', 'halberd'], 'en', 'mount-chaos-steed')).toHaveLength(1)
  })

  it('says so in both languages', () => {
    const three = ['add-hand-weapon', 'two-hand', 'halberd']
    expect(clashes('ch-lord', three)[0]?.message).toBe('Chaos Lord: a model may carry only one extra weapon (carries 3).')
    expect(clashes('ch-lord', three, 'es')[0]?.message).toBe(
      'Comandante del Caos: una miniatura sólo puede portar un arma extra (lleva 3).',
    )
  })

  // Two crewmen could seem to share the two weapons.
  it.each([
    ['ch-chariot', 'Chaos Chariot', 'Carruaje del Caos'],
    ['ch-marauder-chariot', 'Marauder Chariot', 'Carruaje Bárbaro'],
    ['ch-beast-chariot', 'Beastman Chariot', 'Carruaje de los Hombres Bestia'],
  ])('%s: the warning speaks of each crewman', (id, name, nameEs) => {
    const two = ['two-hand', 'halberd']
    expect(clashes(id, two)[0]?.message).toBe(`${name}: each crewman may carry only one extra weapon (carries 2).`)
    expect(clashes(id, two, 'es')[0]?.message).toBe(
      `${nameEs}: cada tripulante sólo puede portar un arma extra (lleva 2).`,
    )
  })
})

describe('OLD-76: Chaos Marauders, Marauder Horsemen and Chaos Hounds may take an officer', () => {
  // Reino del Caos printed p.104 (Bárbaros), p.105 (Jinetes Bárbaros) and
  // p.103 (Mastines), PDF 106 / 107 / 105, read at 160 dpi. Each officer is a
  // Chaos Warrior or Knight who "actúa exactamente como Paladín de la unidad"
  // but "no se trata de un personaje" and "no puede poseer objetos mágicos".
  const chaos = getArmy('chaos')!
  const unit = (id: string) => chaos.units.find((u) => u.id === id)!
  const opt = (unitId: string, id: string) => (unit(unitId).options ?? []).find((o) => o.id === id)
  const pts = (unitId: string, size: number, optionIds: string[]) =>
    entryPoints({ id: 'e', unitId, size, optionIds, magicItemIds: [] }, chaos, [])
  const WARRIOR = { M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 1, I: 6, A: 2, Ld: 9 }

  it('Marauders: a Chaos Warrior officer at +21 plus the unit kit, Chaos armour +10', () => {
    expect(opt('ch-marauders', 'officer')).toMatchObject({ pointsPerModel: 21, flat: true, withUnitKit: true })
    expect(opt('ch-marauders', 'officer-chaos-armour')).toMatchObject({ pointsPerModel: 10, flat: true, requiresOptionId: 'officer' })
    expect(opt('ch-marauders', 'officer')!.profiles).toEqual([{ name: 'Chaos Warrior officer', nameEs: 'Oficial Guerrero del Caos', statLine: WARRIOR }])
    // 10 × (12 + 2 + 2) = 160, officer 21 + 4 = 25, his Chaos armour 10.
    expect(pts('ch-marauders', 10, ['two-hand', 'light-armour'])).toBe(160)
    expect(pts('ch-marauders', 10, ['two-hand', 'light-armour', 'officer'])).toBe(185)
    expect(pts('ch-marauders', 10, ['two-hand', 'light-armour', 'officer', 'officer-chaos-armour'])).toBe(195)
  })

  it('Marauder Horsemen: a Chaos Knight officer at +50 plus the unit kit, Chaos armour +16', () => {
    expect(opt('ch-marauder-horsemen', 'officer')).toMatchObject({ pointsPerModel: 50, flat: true, withUnitKit: true })
    expect(opt('ch-marauder-horsemen', 'officer-chaos-armour')).toMatchObject({ pointsPerModel: 16, flat: true, requiresOptionId: 'officer' })
    // He rides a Chaos Steed: "Corcel del Caos 20 4 0 4 4 1 4 1 5".
    expect(opt('ch-marauder-horsemen', 'officer')!.profiles).toEqual([
      { name: 'Chaos Knight officer', nameEs: 'Oficial Caballero del Caos', statLine: WARRIOR },
      { name: 'Chaos Steed', nameEs: 'Corcel del Caos', statLine: { M: 8, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 1, Ld: 5 } },
    ])
    // 5 × (31 + 2) = 165, officer 50 + 2 = 52, his Chaos armour 16.
    expect(pts('ch-marauder-horsemen', 5, ['flail', 'officer'])).toBe(217)
    expect(pts('ch-marauder-horsemen', 5, ['flail', 'officer', 'officer-chaos-armour'])).toBe(233)
  })

  it('Chaos Hounds: a Chaos Warrior keeper at +24 with his own kit', () => {
    expect(opt('ch-hounds', 'officer')).toMatchObject({ pointsPerModel: 24, flat: true })
    expect(opt('ch-hounds', 'officer')!.withUnitKit).toBeUndefined()
    expect(opt('ch-hounds', 'officer')!.profiles).toEqual([{ name: 'Chaos Warrior keeper', nameEs: 'Guerrero del Caos cuidador', statLine: WARRIOR }])
    const kit = (unit('ch-hounds').options ?? [])
      .filter((o) => o.id !== 'officer')
      .map((o) => [o.id, o.pointsPerModel, o.flat, o.requiresOptionId, o.exclusiveGroup])
    expect(kit).toEqual([
      ['officer-chaos-armour', 7, true, 'officer', undefined],
      ['officer-two-hand', 2, true, 'officer', 'officer-weapon'],
      ['officer-halberd', 2, true, 'officer', 'officer-weapon'],
      ['officer-add-hand-weapon', 1, true, 'officer', 'officer-weapon'],
      ['officer-shield', 1, true, 'officer', undefined],
    ])
    // 5 × 12 = 60, keeper 24 + halberd 2 + shield 1 + Chaos armour 7.
    expect(pts('ch-hounds', 5, ['officer', 'officer-halberd', 'officer-shield', 'officer-chaos-armour'])).toBe(94)
  })
})

// OLD-80, Reino del Caos printed pp.108-110 (PDF 110-112). Gors, Ungors, Bestigors and Chaos
// Hounds "pueden estar al mando de un Paladín Hombre Bestia", who "puede poseer un objeto mágico":
// a champion-rank character, like the Chaos Champion. Row on all four pages, read on the p.110
// scan: "Paladín Hombre Bestia 10 5 4 4 4 2 4 2 7", 60 points (65 with the Bestigors, p.109).
describe('OLD-80: the Beastman Champion leads Gors, Ungors, Bestigors and Chaos Hounds', () => {
  const chaos = getArmy('chaos')!
  const unit = (id: string) => chaos.units.find((u) => u.id === id)!
  const entry = (unitId: string, optionIds: string[] = [], size = 1): RosterEntry => ({
    id: `e-${unitId}-${size}`, unitId, size, optionIds, magicItemIds: [],
  })
  const requires = (entries: RosterEntry[]) => {
    const roster: Roster = { id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0, entries }
    return validateRoster(roster, chaos, 'en').filter((v) => v.rule === 'champion-no-regiment')
  }
  const BEAST_CHAMPION = { M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 2, I: 4, A: 2, Ld: 7 }

  it.each([
    ['ch-beast-champion', 60],
    ['ch-beast-hound-keeper', 60],
    ['ch-bestigor-champion', 65],
  ])('%s: a champion-rank character with one magic item, at %d points', (id, points) => {
    const u = unit(id)
    expect(u.role).toBe('character')
    expect(u.isCharacter).toBe(true)
    expect(u.characterRank).toBe('champion')
    expect(u.canBeGeneral).toBeFalsy()
    expect(u.pointsPerModel).toBe(points)
    expect(u.statLine).toEqual(BEAST_CHAMPION)
    expect(magicItemAllowance(entry(id), u)).toBe(1)
    expect(pointsByRole([entry(id)], chaos).character).toBe(points)
  })

  it("as a hound keeper he buys p.110's kit: one extra weapon, a shield, light or heavy armour", () => {
    // "arma de mano adicional (+1 punto), Arma a Dos Manos (+2 puntos), Alabarda (+2 puntos),
    // Lanza (+1 punto), o Flagelo (+1 punto) ... Escudo (+1 punto), y Armadura Ligera (+2
    // puntos) o Armadura Pesada (+3 puntos)".
    const price = Object.fromEntries((unit('ch-beast-hound-keeper').options ?? []).map((o) => [o.id, o.pointsPerModel]))
    expect(price).toEqual({
      'add-hand-weapon': 1, 'two-hand': 2, halberd: 2, spear: 1, flail: 1,
      shield: 1, 'light-armour': 2, 'heavy-armour': 3,
    })
    expect(entryPoints(entry('ch-beast-hound-keeper', ['halberd', 'shield', 'heavy-armour']), chaos, [])).toBe(66)
  })

  it('the Bestigor Champion comes with halberd and heavy armour, and has a shield when they do (p.109)', () => {
    const led = entry('ch-bestigors', ['shield'], 5)
    const champion = { ...entry('ch-bestigor-champion'), leadsEntryId: led.id }
    expect(entryPoints(champion, chaos, [led, champion])).toBe(66)
    expect(unit('ch-bestigor-champion').max).toBe(1)
  })

  it('each needs a unit he may lead', () => {
    expect(requires([entry('ch-beast-champion')]).length).toBe(1)
    expect(requires([entry('ch-bestigor-champion')]).length).toBe(1)
    for (const [champion, led] of [
      ['ch-beast-champion', 'ch-gors'], ['ch-beast-champion', 'ch-ungors'],
      ['ch-beast-hound-keeper', 'ch-beast-hounds'], ['ch-beast-hound-keeper', 'ch-khazrak-hounds'],
    ]) {
      expect(requires([entry(champion), entry(led, [], 5)]), led).toEqual([])
    }
    // The Warrior-host hounds have their own Chaos Warrior keeper (OLD-76), not this one.
    expect(requires([entry('ch-beast-hound-keeper'), entry('ch-hounds', [], 5)]).length).toBe(1)
    expect(requires([entry('ch-bestigor-champion'), entry('ch-gors', [], 5)]).length).toBe(1)
    expect(requires([entry('ch-bestigor-champion'), entry('ch-bestigors', [], 5)])).toEqual([])
  })

  it('one Beastman Champion per unit he may lead', () => {
    const roster = (n: number): Roster => ({
      id: 'r', name: 'r', armyId: 'chaos', pointsLimit: 0,
      entries: [entry('ch-gors', [], 5), ...Array.from({ length: n }, (_, i) => ({ ...entry('ch-beast-champion'), id: `c${i}` }))],
    })
    const capped = (n: number) => validateRoster(roster(n), chaos, 'en').filter((v) => v.rule === 'champion-shares-regiment')
    expect(capped(1)).toEqual([])
    expect(capped(2).length).toBe(1)
  })

  it('the Beastman hound packs no longer promise a keeper they cannot buy', () => {
    for (const id of ['ch-beast-hounds', 'ch-khazrak-hounds']) {
      expect(unit(id).specialRules?.join(' '), id).not.toMatch(/keeper/i)
    }
  })
})
