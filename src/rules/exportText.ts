import { STAT_KEYS, type Army, type EquipmentOption, type MagicItem, type MountOption, type Roster, type RosterEntry, type StatLine, type StatNotes, type UnitProfile } from '../data/types'
import { championKit } from './championKit'
import { type CarriedMagicItem, bsbPoints, carriedExtras, carriedMagicItems, companionCarriedItems, countedOptionCount, effectiveStatLine, entryPoints, findMagicItem, findUnit, magicStandardPoints, unitOptionCost } from './points'
import { summarize } from './summary'
import { validateRoster } from './validate'
import {
  type DisplayGroup,
  type Lang,
  GROUP_LABEL,
  GROUP_ORDER,
  STAT_LABEL,
  unitGroup,
  armyName,
  unitName,
  optionText,
  mountName,
  profileName,
  magicItemName,
  magicItemDesc,
  fixedExtraName,
  loreName,
  companionName,
  kitLabel,
  ruleText,
  wizardLevelLabel,
  t,
} from '../i18n/lang'
import { getLore } from '../data/lores'
import { isWizardLevelId } from '../data/unitOptions'
import { hasUnitSize } from '../data/unitSize'
import { availableLores, companionMountProfile, partitionOptions, resolveStatNotes, shownProfiles, signedPoints, statCell } from './entryView'

/**
 * An option's label with its price, formatted exactly as the editor shows it:
 * a per-model price on a regiment carries the "/model" suffix so a 1/model
 * shield is not read as 1 point total. Flat and per-crewman options, and every
 * option on a single-model entry (character, chariot, war machine), print a
 * plain total.
 */
function optionLabel(
  unit: UnitProfile,
  option: EquipmentOption,
  optionIds: string[],
  optionCounts: Record<string, number> | undefined,
  lang: Lang,
): string {
  const name = isWizardLevelId(option.id) ? wizardLevelLabel(option.id, lang) : optionText(option.name, lang)
  const perModel = hasUnitSize(unit) && !option.flat && !option.perCrewman ? t('perModel', lang) : ''
  const cost = unitOptionCost(unit, option, optionIds, optionCounts)
  // A free option prints no price (OLD-73): "(+0 pts)" says nothing.
  return cost === 0 ? name : `${name} (${signedPoints(cost)} ${t('pts', lang)}${perModel})`
}

/**
 * A carried magic item as the editor shows it: its price ("included" when the
 * headline already contains it) and, for an item the character's own page
 * fixes (OLD-63), the "fixed" tag.
 */
function carriedItemLabel(c: CarriedMagicItem, lang: Lang): string {
  const price = c.included ? t('includedInCost', lang) : `${c.points} ${t('pts', lang)}`
  const tag = c.fixed ? ` [${t('fixedItem', lang)}]` : ''
  return `${magicItemName(c.item, lang)} (${price})${tag}`
}

/**
 * The entry's counted options (OLD-63) bought at least once, one
 * `<name> ×N (+total pts)` label each.
 */
function countedOptionLabels(unit: UnitProfile, entry: RosterEntry, lang: Lang): string[] {
  return partitionOptions(unit).countedOptions.flatMap((o) => {
    const n = countedOptionCount(o, entry)
    return n > 0 ? [`${optionText(o.name, lang)} ×${n} (+${o.pointsPerModel * n} ${t('pts', lang)})`] : []
  })
}

/** The unit's options the entry toggled on. A counted option is never one, even as a stale id in optionIds. */
const toggledOptions = (unit: UnitProfile, optionIds: string[]): EquipmentOption[] =>
  (unit.options ?? []).filter((o) => optionIds.includes(o.id) && !o.counted)

/** "Lore of Magic: Battle Magic" for an entry whose wizard has chosen one. */
function loreLabels(unit: UnitProfile, entry: RosterEntry, lang: Lang): string[] {
  const lore = entry.loreId && availableLores(unit, entry.optionIds).includes(entry.loreId) ? getLore(entry.loreId) : undefined
  return lore ? [`${t('loreOfMagic', lang)}: ${loreName(lore, lang)}`] : []
}

/** The unit's fixed extras (OLD-63), one `+ <name> (+N pts)` label each. */
function fixedExtraLabels(unit: UnitProfile, entry: RosterEntry, lang: Lang): string[] {
  return carriedExtras(entry, unit).map((x) => `+ ${fixedExtraName(x, lang)} (+${x.points} ${t('pts', lang)})`)
}

const STAT_COL = 4

/**
 * A quick-reference characteristic table (monospace-aligned): a header row of
 * localized stat labels and a row of values. Absent stats render as "–", and a
 * resolved `notes` entry prints the book's own token ("5D6", "1D6", "2-10",
 * "Especial") in its column instead of a number (`statCell` owns that rule,
 * shared with the editor's stat strip).
 * An optional `label` (mount / chariot profile) is printed above the rows.
 *
 * Columns are sized to their own content, so a wide cell ("1D6+2") pushes its
 * column out instead of shunting the header and value rows out of alignment.
 */
function statTableLines(
  statLine: Partial<StatLine>,
  lang: Lang,
  label?: string,
  notes?: StatNotes,
): string[] {
  const lines: string[] = []
  if (label) lines.push(`  · ${label}`)
  const cells = STAT_KEYS.map((k) => statCell(k, statLine, lang, notes))
  const widths = STAT_KEYS.map((k, i) =>
    Math.max(STAT_COL, STAT_LABEL[lang][k].length + 1, cells[i].length + 1),
  )
  lines.push('  ' + STAT_KEYS.map((k, i) => STAT_LABEL[lang][k].padEnd(widths[i])).join('').trimEnd())
  lines.push('  ' + cells.map((c, i) => c.padEnd(widths[i])).join('').trimEnd())
  return lines
}

/** What he has besides his options: the kit of the regiment he leads, and what his own page gives him. */
function equipmentLines(entry: RosterEntry, unit: UnitProfile, entries: RosterEntry[], army: Army, lang: Lang): string[] {
  const kit = kitLabel(championKit(entry, unit, entries, army), lang)
  const extras = fixedExtraLabels(unit, entry, lang)
  return [
    ...(kit ? [`  ${kit}`] : []),
    ...(extras.length > 0 ? [`  ${t('fixedEquipment', lang)}:`, ...extras.map((x) => `    ${x}`)] : []),
  ]
}

/** An entry's own name line, without its price: "[General] ", "20x " and the unit's name. */
function entryHeading(entry: RosterEntry, unit: UnitProfile, lang: Lang): string {
  const star = entry.isGeneral ? `[${t('general', lang)}] ` : ''
  const prefix = hasUnitSize(unit) ? `${entry.size}x ` : ''
  return `${star}${prefix}${unitName(unit, lang)}`
}

const chosenMount = (entry: RosterEntry, unit: UnitProfile): MountOption | undefined =>
  entry.mountId ? unit.mounts?.find((m) => m.id === entry.mountId) : undefined

const mountLabel = (mount: MountOption, lang: Lang): string =>
  `${mountName(mount, lang)} (+${mount.points} ${t('pts', lang)})`

/** The chosen mount's own options the entry toggled on (e.g. a chariot's crew). */
const mountOptionLabels = (mount: MountOption | undefined, entry: RosterEntry, lang: Lang): string[] =>
  (mount?.options ?? []).filter((o) => entry.optionIds.includes(o.id)).map((o) => optionText(o.name, lang))

const pricedItemLabel = (item: MagicItem, points: number, lang: Lang): string =>
  `${magicItemName(item, lang)} (${points} ${t('pts', lang)})`

/** The unit's magic standard (carried by its standard bearer), if it has one. */
function magicStandard(entry: RosterEntry, unit: UnitProfile, army: Army, lang: Lang): { item: MagicItem; label: string } | undefined {
  const item = entry.magicStandardId ? findMagicItem(army, entry.magicStandardId) : undefined
  return item && { item, label: pricedItemLabel(item, magicStandardPoints(unit, item), lang) }
}

/** One entry in the list at the top: its cost and one line for each thing it bought. */
function summaryLines(entry: RosterEntry, unit: UnitProfile, entries: RosterEntry[], army: Army, lang: Lang): string[] {
  const bsb = bsbPoints(unit, entry)
  const mount = chosenMount(entry, unit)
  const kit = kitLabel(championKit(entry, unit, entries, army), lang)
  const holder = unit.companionMagicItems
  const standard = magicStandard(entry, unit, army, lang)
  return [
    `${entryHeading(entry, unit, lang)} ............ ${entryPoints(entry, army, entries)} ${t('pts', lang)}`,
    ...toggledOptions(unit, entry.optionIds).map((o) => `    + ${optionLabel(unit, o, entry.optionIds, entry.optionCounts, lang)}`),
    ...countedOptionLabels(unit, entry, lang).map((c) => `    + ${c}`),
    ...loreLabels(unit, entry, lang).map((l) => `    + ${l}`),
    ...(bsb > 0 ? [`    + ${t('battleStandard', lang)} (+${bsb} ${t('pts', lang)})`] : []),
    ...(mount ? [`    + ${mountLabel(mount, lang)}`] : []),
    ...mountOptionLabels(mount, entry, lang).map((o) => `      + ${o}`),
    ...(kit ? [`    + ${kit}`] : []),
    ...fixedExtraLabels(unit, entry, lang).map((x) => `    ${x}`),
    ...carriedMagicItems(entry, unit, army).map((c) => `    * ${carriedItemLabel(c, lang)}`),
    ...(holder
      ? companionCarriedItems(entry, unit, army).map((i) => `    * ${companionName(holder, lang)}: ${pricedItemLabel(i, i.points, lang)}`)
      : []),
    ...(standard ? [`    * ${standard.label}`] : []),
  ]
}

/** Every stat table of an entry: its own, its mount's and any other profile, as the editor shows them. */
function profileLines(entry: RosterEntry, unit: UnitProfile, mount: MountOption | undefined, lang: Lang): string[] {
  const lines: string[] = []
  // Some options (e.g. O&G shaman wizard levels) replace the whole statLine.
  const statLine = effectiveStatLine(unit, entry.optionIds)
  if (statLine) lines.push(...statTableLines(statLine, lang, undefined, resolveStatNotes(unit, lang)))
  // The mount row directly beneath the rider, paired exactly as the editor
  // pairs it: a cavalry regiment's fixed steed, or the profile of the
  // character's chosen mount — whose label also carries the mount's cost.
  const label = mount && mountLabel(mount, lang)
  const companion = companionMountProfile(unit, mount)
  if (companion) {
    const companionLabel = companion === unit.mount ? profileName(companion, lang) : label
    lines.push(...statTableLines(companion.statLine, lang, companionLabel, resolveStatNotes(companion, lang)))
  }
  // Extra display-only profiles: chariot crew / chassis / draught beasts, a
  // companion, and those of the options bought (OLD-71), as the editor shows them.
  for (const p of shownProfiles(unit, entry)) {
    lines.push(...statTableLines(p.statLine, lang, profileName(p, lang), resolveStatNotes(p, lang)))
  }
  // A chariot mount has no single statline: it contributes its crew /
  // draught-beast / chassis rows instead, under its own label.
  if (mount && !mount.statLine) lines.push(`  · ${label}`)
  for (const p of mount?.profiles ?? []) {
    lines.push(...statTableLines(p.statLine, lang, profileName(p, lang), resolveStatNotes(p, lang)))
  }
  return lines
}

/** Every magic item of an entry with its rules text: its own, its companion's and its standard. */
function magicItemLines(entry: RosterEntry, unit: UnitProfile, army: Army, lang: Lang): string[] {
  const line = (label: string, item: MagicItem) => {
    const desc = magicItemDesc(item, lang)
    return `    * ${label}${desc ? ` — ${desc}` : ''}`
  }
  const section = (title: string, rows: string[]) => (rows.length > 0 ? [`  ${title}:`, ...rows] : [])
  // The fixed companion's own items (Niblit, OLD-72).
  const holder = unit.companionMagicItems
  const standard = magicStandard(entry, unit, army, lang)
  return [
    ...section(t('magicItems', lang), carriedMagicItems(entry, unit, army).map((c) => line(carriedItemLabel(c, lang), c.item))),
    ...(holder
      ? section(
          `${companionName(holder, lang)} (${t('magicItems', lang)})`,
          companionCarriedItems(entry, unit, army).map((i) => line(pricedItemLabel(i, i.points, lang), i)),
        )
      : []),
    ...(standard ? section(t('magicStandard', lang), [line(standard.label, standard.item)]) : []),
  ]
}

/**
 * A full detail block for one roster entry: total points, the quick-reference
 * stat table (plus any mount / chariot profiles), selected options, special
 * abilities, and magic items with their points and rules text.
 */
function unitDetailBlock(entry: RosterEntry, unit: UnitProfile, entries: RosterEntry[], army: Army, lang: Lang): string[] {
  const mount = chosenMount(entry, unit)
  const options = [
    ...toggledOptions(unit, entry.optionIds).map((o) => optionLabel(unit, o, entry.optionIds, entry.optionCounts, lang)),
    ...countedOptionLabels(unit, entry, lang),
    ...mountOptionLabels(mount, entry, lang),
  ]
  const rules = (unit.specialRules ?? []).map((r) => ruleText(r, lang))
  return [
    '',
    `${entryHeading(entry, unit, lang)} — ${entryPoints(entry, army, entries)} ${t('pts', lang)}`,
    ...profileLines(entry, unit, mount, lang),
    ...(options.length > 0 ? [`  ${t('options', lang)}: ${options.join(', ')}`] : []),
    ...loreLabels(unit, entry, lang).map((l) => `  ${l}`),
    ...(rules.length > 0 ? [`  ${t('specialAbilities', lang)}: ${rules.join(', ')}`] : []),
    ...equipmentLines(entry, unit, entries, army, lang),
    ...magicItemLines(entry, unit, army, lang),
  ]
}

interface ListedEntry {
  entry: RosterEntry
  unit: UnitProfile
}

/** The roster's entries under their headings, in display order. An entry whose unit is gone from the data is left out. */
function entriesByGroup(roster: Roster, army: Army): { group: DisplayGroup; listed: ListedEntry[] }[] {
  const all = roster.entries.flatMap((entry) => {
    const unit = findUnit(army, entry.unitId)
    return unit ? [{ entry, unit }] : []
  })
  return GROUP_ORDER.map((group) => ({ group, listed: all.filter(({ unit }) => unitGroup(unit) === group) })).filter(
    ({ listed }) => listed.length > 0,
  )
}

/** Render a roster as a clean, copy-pasteable plaintext army list. */
export function exportRosterText(roster: Roster, army: Army, lang: Lang = 'en'): string {
  const lines: string[] = []
  const s = summarize(roster, army)
  const es = lang === 'es'
  const groups = entriesByGroup(roster, army)

  lines.push(roster.name)
  lines.push(`${armyName(army, lang)} — ${es ? 'Old Battle · 5ª Edición' : 'Old Battle · 5th Edition'}`)
  lines.push(`${s.total} / ${s.limit} ${t('pts', lang)}`)
  lines.push('='.repeat(40))

  for (const { group, listed } of groups) {
    lines.push('')
    lines.push(`-- ${GROUP_LABEL[lang][group].toUpperCase()} --`)
    for (const { entry, unit } of listed) lines.push(...summaryLines(entry, unit, roster.entries, army, lang))
  }

  // --- Detailed per-unit reference: stats, options, abilities, magic items ---
  if (groups.length > 0) {
    lines.push('')
    lines.push('='.repeat(40))
    lines.push(t('unitDetails', lang).toUpperCase())
    lines.push('='.repeat(40))
    for (const { entry, unit } of groups.flatMap((g) => g.listed)) {
      lines.push(...unitDetailBlock(entry, unit, roster.entries, army, lang))
    }
  }

  const violations = validateRoster(roster, army, lang)
  if (violations.length > 0) {
    lines.push('')
    lines.push(`-- ${t('musterCheck', lang).toUpperCase()} --`)
    for (const v of violations) {
      lines.push(`${v.severity === 'error' ? '[!]' : '[~]'} ${v.message}`)
    }
  }

  lines.push('')
  lines.push(
    es
      ? 'Creado con Old Battle — Creador de Ejércitos de 5ª Edición (herramienta no oficial de aficionados).'
      : 'Built with Old Battle — 5th Edition Army Builder (unofficial fan tool).',
  )
  return lines.join('\n')
}
