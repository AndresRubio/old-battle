import type {
  Army,
  CompanionMagicItems,
  CharacterRank,
  FixedExtra,
  MagicItemCategory,
  RosterEntry,
  UnitProfile,
} from '../data/types'
import { carriedExtras, carriedMagicItems, companionCarriedItems, findMagicItem, findUnit, isFixedMagicItem, type CarriedMagicItem } from './points'
import type { Finding } from './messages'

/**
 * The 5th-edition magic-item rules, in one module: how many items a character
 * may carry and which combinations are legal. Both the Muster Check
 * (validate.ts) and the editor UI (EntryRow) consume this interface, so display
 * and enforcement cannot diverge. See research/magic-items-5e.md.
 */

/**
 * Map a character rank to its magic-item allowance (5th ed limits by COUNT,
 * not points).
 *
 * The canonical chart (Warhammer Magia p.30) lists four entries beyond these
 * seven ranks. None of them needs a field of its own — each is already
 * expressible in the data, and the choice is deliberate:
 *
 * - **Vampire Count 2 / Liche 3** — numerically identical to `hero` / `lord`.
 * - **Wight — 1 *in addition to* his Wight Blade.** The blade is innate
 *   equipment, not a pool item: army lists grant it in `specialRules` and bake
 *   its cost into `pointsPerModel`, so it never lands in `magicItemIds` and
 *   costs no slot. That also settles the restricted-category question — an
 *   innate blade cannot collide with a chosen magic weapon.
 * - **Slann Mage-Priest — +1 on his normal wizard level.** Folded into the
 *   rank: `lz-slann` is `wizard2` (2 items at level 1) and its level upgrades
 *   carry `magicItemSlotsDelta`, giving the book's 2→3→4→5.
 *
 * Both special cases are pinned by tests in `src/rules/validate.test.ts`, since
 * they hold by virtue of how the data is written rather than by engine logic.
 */
export const MAGIC_ITEM_ALLOWANCE: Record<CharacterRank, number> = {
  champion: 1,
  hero: 2,
  lord: 3,
  wizard1: 1,
  wizard2: 2,
  wizard3: 3,
  wizard4: 4,
}

/** Categories restricted to at most ONE per character in 5th ed. */
const RESTRICTED_CATEGORIES: ReadonlySet<MagicItemCategory> = new Set([
  'weapon',
  'armour',
  'shield',
  'ward',
  'banner',
  'boundSpell',
])

/**
 * Effective magic-item allowance for a character entry: the unit's own
 * `magicItemSlots` when it declares one, otherwise its rank's figure from the
 * chart, plus any option deltas on top.
 */
export function magicItemAllowance(entry: RosterEntry, unit: UnitProfile): number {
  const base =
    unit.magicItemSlots ??
    (unit.characterRank ? MAGIC_ITEM_ALLOWANCE[unit.characterRank] : 0)
  const delta = (unit.options ?? [])
    .filter((o) => entry.optionIds.includes(o.id) && o.magicItemSlotsDelta)
    .reduce((sum, o) => sum + (o.magicItemSlotsDelta ?? 0), 0)
  return base + delta
}

/** The entry's fixed extras that are one magic item each: a Dwarf rune group (OLD-69). */
const magicExtras = (entry: RosterEntry, unit: UnitProfile): FixedExtra[] =>
  carriedExtras(entry, unit).filter((x) => x.magicItem)

/**
 * How many of the allowance the entry uses (OLD-69): every carried item (fixed
 * and picked) plus each fixed extra that is a magic item, such as a Dwarf rune
 * group. The Muster Check and the editor's counter both read this number; a
 * caller that already holds the carried list passes it to avoid recomputing.
 *
 * A unit with `bsbBannerFree` (OLD-73, the Slann General) does not count one
 * picked magic banner while he is the army General and its Battle Standard
 * Bearer (Hombres Lagarto p.73: "one of the General's magic items"). At most one is
 * set aside; a second banner is a category clash and still uses a slot.
 */
export function usedMagicItemSlots(
  entry: RosterEntry,
  unit: UnitProfile,
  army: Army,
  carried: CarriedMagicItem[] = carriedMagicItems(entry, unit, army),
): number {
  const freeBanner = entry.isBSB && entry.isGeneral && unit.bsbBannerFree && carried.some((c) => !c.fixed && c.item.category === 'banner')
  return carried.length - (freeBanner ? 1 : 0) + magicExtras(entry, unit).length
}

/**
 * Whether the character's own page lets him carry this item (OLD-69). False
 * only for a unit with `allowedMagicItems` when the item is neither on that
 * list nor one of his fixed items. Every other unit chooses freely.
 */
/**
 * Whether this entry may carry a magic banner: only a Battle Standard Bearer
 * may (FAQ v2.20 §23.2), so a character needs the BSB toggle on, or to be a
 * dedicated BSB profile. A wizard has no BSB option and never qualifies.
 * The validator and the picker both ask this, so they cannot diverge.
 */
export function canCarryMagicBanner(entry: RosterEntry, unit: UnitProfile): boolean {
  return Boolean(entry.isBSB || unit.isBSB)
}

export function isMagicItemAllowed(unit: UnitProfile, itemId: string): boolean {
  return !unit.allowedMagicItems || unit.allowedMagicItems.includes(itemId) || isFixedMagicItem(unit, itemId)
}

/**
 * All per-entry magic-item findings for one roster entry: non-characters may
 * carry none; characters are limited by count (rank + option deltas), to one
 * item per restricted category, one crown and one helm (FAQ v2.20 §19.5), and
 * only a Battle Standard Bearer may carry a magic banner (FAQ v2.20 §23.2).
 * Returns nothing when the entry carries no items.
 *
 * Works on the CARRIED items (OLD-63): the unit's fixed items plus the user's
 * picks. Fixed items count toward the allowance like picked ones, since every
 * page that states the number includes them. The page sets the fixed loadout,
 * so a category clash, a crown/helm clash or a banner on a non-BSB is reported
 * only when at least one item involved is user-picked.
 */
export function entryMagicItemFindings(entry: RosterEntry, unit: UnitProfile, army: Army): Finding[] {
  const carried = carriedMagicItems(entry, unit, army)
  const used = usedMagicItemSlots(entry, unit, army, carried)
  if (used === 0) return []
  if (!unit.isCharacter) {
    return [
      {
        severity: 'error',
        rule: 'magic-items-noncharacter',
        params: { unit },
        entryId: entry.id,
      },
    ]
  }

  // OLD-69: a page that names the only items he may carry. A saved roster can
  // still hold another pick, so each one is reported.
  const notAllowed: Finding[] = []
  if (unit.allowedMagicItems) {
    const allowed = unit.allowedMagicItems
      .map((id) => findMagicItem(army, id))
      .filter((i): i is NonNullable<typeof i> => i !== undefined)
    for (const c of carried) {
      if (c.fixed || isMagicItemAllowed(unit, c.item.id)) continue
      notAllowed.push({
        severity: 'warning',
        rule: 'magic-items-not-allowed',
        params: { unit, item: c.item, allowed },
        entryId: entry.id,
      })
    }
  }

  return carriedItemFindings({
    carried,
    fixedCategories: magicExtras(entry, unit).flatMap((x) => x.category ?? []),
    used,
    allowance: magicItemAllowance(entry, unit),
    isBSB: canCarryMagicBanner(entry, unit),
    unit,
    entryId: entry.id,
    afterCount: notAllowed,
  })
}

/**
 * The four checks every item-carrying holder shares, on the list it carries:
 * count over its allowance, one item per restricted category, one crown and one
 * helm (FAQ v2.20 §19.5), and a magic banner only for a Battle Standard Bearer
 * (FAQ v2.20 §23.2). A character and a unit's fixed companion (OLD-72) both go
 * through here, so the two cannot diverge. `holder` makes the messages name the
 * companion instead of the unit; `afterCount` are findings that belong right
 * after the count one, keeping the report order. A category clash, a crown/helm
 * clash or a banner is raised only when at least one item involved is
 * user-picked (OLD-63: the page sets the fixed loadout).
 */
function carriedItemFindings(o: {
  carried: CarriedMagicItem[]
  /** The categories his fixed extras fill: a Dwarf's weapon runes are his magic weapon. */
  fixedCategories?: MagicItemCategory[]
  used: number
  allowance: number
  isBSB: boolean
  unit: UnitProfile
  entryId: string
  holder?: CompanionMagicItems
  afterCount?: Finding[]
}): Finding[] {
  const { carried, unit, entryId, holder } = o
  const who = holder ? { unit, holder } : { unit }
  const findings: Finding[] = []

  if (o.used > o.allowance) {
    findings.push({
      severity: 'warning',
      rule: 'magic-items-count',
      params: { ...who, carried: o.used, allowance: o.allowance },
      entryId,
    })
  }
  findings.push(...(o.afterCount ?? []))

  /** Count per key, and whether any item behind the count is user-picked. */
  const tally = <K>(keyOf: (c: CarriedMagicItem) => K | undefined) => {
    const out = new Map<K, { count: number; picked: boolean }>()
    for (const c of carried) {
      const key = keyOf(c)
      if (key === undefined) continue
      const prev = out.get(key) ?? { count: 0, picked: false }
      out.set(key, { count: prev.count + 1, picked: prev.picked || !c.fixed })
    }
    return out
  }

  // One per restricted category
  for (const [category, { count: items, picked }] of tally((c) => c.item.category)) {
    const count = items + (o.fixedCategories ?? []).filter((c) => c === category).length
    if (count > 1 && picked && RESTRICTED_CATEGORIES.has(category)) {
      findings.push({ severity: 'warning', rule: 'magic-items-category', params: { ...who, category, count }, entryId })
    }
  }

  // FAQ v2.20 §19.5: at most one crown and one helm.
  for (const [group, { count, picked }] of tally((c) => c.item.exclusiveGroup)) {
    if (count > 1 && picked) {
      findings.push({ severity: 'warning', rule: 'magic-items-exclusive-group', params: { ...who, group, count }, entryId })
    }
  }

  // FAQ v2.20 §23.2: only a Battle Standard Bearer may carry a magic banner.
  if (!o.isBSB && carried.some((c) => !c.fixed && c.item.category === 'banner')) {
    findings.push({ severity: 'warning', rule: 'magic-items-banner-bsb', params: who, entryId })
  }

  return findings
}

/**
 * The magic-item findings for the unit's fixed companion (OLD-72, Niblit,
 * Orcos y Goblins p.91), which are the same four checks as a character's but on
 * his own items: count over his `slots`, one item per restricted category, one
 * crown and one helm, and a magic banner only if he is the BSB. His items are
 * counted apart from the unit's, so none of these see Grom's. Each finding
 * names the companion. Ids missing from the army's pool are ignored, exactly
 * as a character's are (`carriedMagicItems`).
 */
export function companionMagicItemFindings(entry: RosterEntry, unit: UnitProfile, army: Army): Finding[] {
  const holder = unit.companionMagicItems
  const items = companionCarriedItems(entry, unit, army)
  if (!holder || items.length === 0) return []
  return carriedItemFindings({
    carried: items.map((item) => ({ item, fixed: false, included: false, points: item.points })),
    used: items.length,
    allowance: holder.slots,
    isBSB: Boolean(holder.isBSB),
    unit,
    entryId: entry.id,
    holder,
  })
}

/**
 * Army-wide item uniqueness — 5th ed (Magic supplement p.33): the same magic
 * item may not be included in an army more than once. Exceptions are flagged
 * `duplicable` on the item (Dispel Scrolls, Chaos Armour, Familiars). A unit's
 * magic standard shares the uniqueness pool with characters' items, and a
 * character's fixed items (OLD-63) count like picked ones. So do the master
 * runes on a special character's rune groups (OLD-69, Enanos p.24 Law 4: no
 * master rune may be used more than once). The count is of characters: one
 * entry that both has a rune on his page and buys it again counts once. A
 * unit's fixed companion (OLD-72, Niblit) is one more user: he shares the
 * army's pool but not the unit's own picks.
 */
export function armyItemUniquenessFindings(entries: RosterEntry[], army: Army): Finding[] {
  const itemUsers = new Map<string, number>()
  for (const e of entries) {
    const unit = findUnit(army, e.unitId)
    const ids = new Set(unit ? carriedMagicItems(e, unit, army).map((c) => c.item.id) : e.magicItemIds)
    for (const x of unit ? carriedExtras(e, unit) : []) {
      for (const id of x.uniqueItemIds ?? []) ids.add(id)
    }
    for (const id of ids) {
      itemUsers.set(id, (itemUsers.get(id) ?? 0) + 1)
    }
    for (const item of unit ? companionCarriedItems(e, unit, army) : []) {
      itemUsers.set(item.id, (itemUsers.get(item.id) ?? 0) + 1)
    }
    if (e.magicStandardId) {
      itemUsers.set(e.magicStandardId, (itemUsers.get(e.magicStandardId) ?? 0) + 1)
    }
  }
  const findings: Finding[] = []
  for (const [id, count] of itemUsers) {
    if (count < 2) continue
    const item = findMagicItem(army, id)
    if (!item || item.duplicable) continue
    findings.push({ severity: 'error', rule: 'magic-items-unique', params: { item, count } })
  }
  return findings
}

/**
 * The Chaos gods' standards (OLD-88, Reino del Caos p.60). A unit or Battle
 * Standard Bearer may carry one only "si lo permite la lista de ejército", as
 * its `godStandards` declares: the god of the General's Mark ("el Señor de la
 * Guerra que esté al mando de la horda posee la Marca del Caos apropiada"),
 * any god (Beastmen and Minotaurs), or its own god (daemon units). The General
 * bears a Mark he bought as an option or the `godMark` of his profile.
 */
export function godStandardFindings(entries: RosterEntry[], army: Army): Finding[] {
  const generalMarks = new Set<string>()
  for (const e of entries) {
    if (!e.isGeneral) continue
    e.optionIds.forEach((id) => generalMarks.add(id))
    const mark = findUnit(army, e.unitId)?.godMark
    if (mark) generalMarks.add(mark)
  }
  const findings: Finding[] = []
  for (const e of entries) {
    const unit = findUnit(army, e.unitId)
    if (!unit) continue
    // A banner the carrier may not hold at all already has its own warning
    // (magic-standard-not-allowed, magic-items-banner-bsb): only legal banners are checked.
    const standard = e.magicStandardId && unit.magicStandard ? findMagicItem(army, e.magicStandardId) : undefined
    const characterBanners = canCarryMagicBanner(e, unit) ? carriedMagicItems(e, unit, army).map((c) => c.item) : []
    const banners = [...characterBanners, ...(standard ? [standard] : [])]
    for (const item of banners) {
      const mark = item.godMark
      if (!mark) continue
      const access = unit.godStandards
      const allowed =
        access === 'any' ||
        (access === 'warlord' && generalMarks.has(mark)) ||
        (typeof access === 'object' && access.mark === mark)
      if (allowed) continue
      findings.push({
        severity: 'warning',
        rule: 'god-standard-not-allowed',
        params: {
          unit,
          item,
          access: access === undefined ? 'none' : access === 'warlord' ? 'warlord' : 'own-god',
          mark: markOption(army, mark),
        },
        entryId: e.id,
      })
    }
  }
  return findings
}

/** The Mark option a god's standard names, for the message (any profile that offers it). */
const markOption = (army: Army, markId: string) =>
  army.units.flatMap((u) => u.options ?? []).find((o) => o.id === markId)
