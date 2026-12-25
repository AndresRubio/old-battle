import type {
  CompanionMagicItems,
  EquipmentOption,
  MagicItem,
  MagicItemCategory,
  MountOption,
  RuleViolation,
  Severity,
  UnitProfile,
} from '../data/types'
import type { CapStatus } from './summary'
import {
  type Lang,
  unitName,
  companionName,
  mountName,
  optionText,
  magicItemName,
  CATEGORY_LABEL,
} from '../i18n/lang'

/**
 * The bilingual prose of every Muster Check violation, keyed by rule id.
 *
 * Rule logic (the checks validate.ts lists) produces typed `Finding`s and never
 * sees the language; this table turns a finding into the user-facing sentence.
 * All EN/ES phrasing and all name resolution (units, mounts, items, category
 * labels) lives HERE — one naming path, one place to test the wording.
 */

/** Typed parameters each rule's message is built from. */
export interface RuleParams {
  'points-over': { total: number; limit: number }
  'no-general': Record<string, never>
  'multiple-generals': { count: number }
  'invalid-general': { unit: UnitProfile }
  /** OLD-71: a character his page makes the General (Archaon) who is not. */
  'must-be-general': { unit: UnitProfile }
  'multiple-bsbs': { count: number }
  'characters-over': { cap: CapStatus }
  'regiments-min': { cap: CapStatus }
  'warmachines-over': { cap: CapStatus }
  'monsters-over': { cap: CapStatus }
  'unit-max': { unit: UnitProfile; count: number }
  'unit-group-max': { labelEn: string; labelEs: string; max: number; count: number }
  'unit-ratio-max': { labelEn: string; labelEs: string; allowed: number; count: number }
  'unit-requires': {
    labelEn: string
    labelEs: string
    requiresLabelEn?: string
    requiresLabelEs?: string
    /** The prerequisite must be the General (`requiresGeneral`), not just present. */
    asGeneral?: boolean
    /** Fallback when no explicit requires-label: the prerequisite units (or raw ids). */
    fallbackUnits: (UnitProfile | string)[]
  }
  /** A regiment champion with none of the units he may lead in the army. */
  'champion-no-regiment': { unit: UnitProfile; leads: UnitProfile[] }
  /** Champions competing for fewer regiments than there are champions. */
  'champion-shares-regiment': { champions: UnitProfile[]; championCount: number; regiments: UnitProfile[]; regimentCount: number }
  /** A champion whose regiment is not chosen yet, so his kit is not in his price. */
  'champion-regiment-unset': { unit: UnitProfile }
  'champion-mount-other-regiment': { unit: UnitProfile; mount: MountOption; regiments: UnitProfile[] }
  'champion-mount-missing': { unit: UnitProfile; mount: MountOption; regiment: UnitProfile }
  /** Chaos warbands: the units he may take do not reach what his host must be worth. */
  'warband-too-small': { unit: UnitProfile; need: number; have: number }
  /** They would, one warlord at a time, but no unit can be in two hosts. */
  'warbands-shared': { warlords: UnitProfile[]; need: number; have: number }
  'unknown-unit': { unitId: string }
  'min-size': { unit: UnitProfile; size: number; minSize: number }
  'standard-required': { unit: UnitProfile }
  'max-size': { unit: UnitProfile; size: number; maxSize: number }
  'magic-items-noncharacter': { unit: UnitProfile }
  /** OLD-72: `holder` is the unit's fixed companion (Niblit) when the finding is about his items, not the unit's. */
  'magic-items-count': { unit: UnitProfile; carried: number; allowance: number; holder?: CompanionMagicItems }
  'magic-items-category': { unit: UnitProfile; category: MagicItemCategory; count: number; holder?: CompanionMagicItems }
  'magic-items-exclusive-group': { unit: UnitProfile; group: 'crown' | 'helm'; count: number; holder?: CompanionMagicItems }
  'magic-items-banner-bsb': { unit: UnitProfile; holder?: CompanionMagicItems }
  /** OLD-69: `allowed` is the page's allow-list, empty when only his fixed items are permitted. */
  'magic-items-not-allowed': { unit: UnitProfile; item: MagicItem; allowed: MagicItem[] }
  'magic-standard-not-allowed': { unit: UnitProfile }
  'magic-standard-no-bearer': { unit: UnitProfile }
  'magic-standard-invalid-item': { unit: UnitProfile; item?: MagicItem; itemId: string }
  /** OLD-88: a Chaos god's standard on a carrier whose list (`godStandards`) does not grant it. */
  'god-standard-not-allowed': {
    unit: UnitProfile
    item: MagicItem
    access: 'none' | 'warlord' | 'own-god'
    mark?: EquipmentOption
  }
  'options-exclusive-group': { unit: UnitProfile; group: string; count: number }
  'mount-options-stale': { unit: UnitProfile; mount: MountOption; options: EquipmentOption[] }
  'option-requires-mount': { unit: UnitProfile; option: EquipmentOption }
  /** OLD-73: an option the army has only one of (the Dwarf Throne of Power) taken by `count` entries. */
  'option-one-per-army': { option: EquipmentOption; count: number }
  /** OLD-73: an option only the army General may take, on an entry that is not the General. */
  'option-general-only': { unit: UnitProfile; option: EquipmentOption }
  /** OLD-73: an option bought without the option of the same unit it needs (a bodyguard standard bearer without the bodyguard). */
  'option-requires-option': { unit: UnitProfile; option: EquipmentOption; required: EquipmentOption }
  /** OLD-71: a character who always rides one of `mounts` (Imrik) has none. */
  'mount-required': { unit: UnitProfile; mounts: MountOption[] }
  'mount-requires-option': {
    unit: UnitProfile
    mount: MountOption
    requiredOption?: EquipmentOption
    requiredOptionId: string
  }
  'magic-items-unique': { item: MagicItem; count: number }
}

export type RuleId = keyof RuleParams

/** A violation before its message is rendered: rule id + typed params. */
export type Finding = {
  [K in RuleId]: { severity: Severity; rule: K; params: RuleParams[K]; entryId?: string }
}[RuleId]

/** Build a finding, with its params checked against its rule. */
export function finding<K extends RuleId>(
  severity: Severity,
  rule: K,
  params: RuleParams[K],
  entryId?: string,
): Finding {
  return { severity, rule, params, entryId } as Finding
}

type MessageBuilder<K extends RuleId> = (p: RuleParams[K], lang: Lang) => string

const un = (p: { unit: UnitProfile }, lang: Lang) => unitName(p.unit, lang)

/** Who the magic-item finding is about: the unit's fixed companion when it has a `holder` (OLD-72), else the unit. */
const holderName = (p: { unit: UnitProfile; holder?: CompanionMagicItems }, lang: Lang) =>
  p.holder ? companionName(p.holder, lang) : un(p, lang)

/**
 * Bilingual labels for `EquipmentOption.exclusiveGroup` ids, plus whether the
 * group is exclusive per model (a Mark of Chaos), per crewman of a chariot, or
 * per unit (a Troll unit's type — O&G p.86: "los Trolls deben estar organizados
 * en unidades del mismo tipo"). Without an entry here a group's raw id would
 * reach the user.
 */
const EXCLUSIVE_GROUP_LABEL: Record<string, { scope: 'model' | 'crewman' | 'unit'; en: string; es: string }> = {
  mark: { scope: 'model', en: 'one Mark of Chaos', es: 'una Marca del Caos' },
  'troll-type': { scope: 'unit', en: 'one troll type', es: 'de un solo tipo de troll' },
  // A model wears one body armour: light or heavy (Reglamento p.30), or Chaos
  // armour instead of either (Reino del Caos p.100).
  armour: { scope: 'model', en: 'one kind of armour', es: 'un tipo de armadura' },
  // OLD-76: the Chaos Hounds keeper takes a two-handed weapon, a halberd "o" an
  // additional hand weapon (Reino del Caos p.103).
  'officer-weapon': { scope: 'model', en: "one of the officer's extra weapons", es: 'una de las armas extra del oficial' },
  // OLD-82, OLD-83: Chaos and Beastman characters and units take one weapon from a list
  // joined by "o" (Reino del Caos pp.100-110, 119), and so does each crewman of their
  // chariots (pp.104, 109).
  weapon: { scope: 'model', en: 'one extra weapon', es: 'un arma extra' },
  'crew-weapon': { scope: 'crewman', en: 'one extra weapon', es: 'un arma extra' },
  // A daemon buys one level of Master of Sorcery (Reino del Caos p.68).
  'master-of-sorcery': { scope: 'model', en: 'one level of Master of Sorcery', es: 'un nivel de Maestro de la Hechicería' },
}

/** "sólo se permite 1", "sólo se permiten 2"; none at all is "no se permite ninguno". */
const onlyAllowedEs = (n: number | undefined): string =>
  n === 0 ? 'no se permite ninguno' : `sólo se ${n === 1 ? 'permite' : 'permiten'} ${n}`

const MESSAGES: { [K in RuleId]: MessageBuilder<K> } = {
  'points-over': (p, lang) =>
    lang === 'es'
      ? `El ejército suma ${p.total} ptos, ${p.total - p.limit} por encima del límite de ${p.limit} ptos.`
      : `Army is ${p.total} pts, over the ${p.limit} pt limit by ${p.total - p.limit}.`,
  'no-general': (_p, lang) =>
    lang === 'es'
      ? 'Todo ejército debe tener un General. Nombra General a un personaje.'
      : 'Every army must have a General. Nominate one character as the General.',
  'multiple-generals': (p, lang) =>
    lang === 'es'
      ? `Sólo se permite un General (hay ${p.count}).`
      : `Only one General is allowed (found ${p.count}).`,
  'invalid-general': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)} no puede ser el General del ejército.`
      : `${un(p, lang)} cannot be the army General.`,
  'must-be-general': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: debe ser el General del ejército.`
      : `${un(p, lang)}: must be the army General.`,
  'multiple-bsbs': (p, lang) =>
    lang === 'es'
      ? `Sólo se permite un Portaestandarte de Batalla (hay ${p.count}).`
      : `Only one Battle Standard Bearer is allowed (found ${p.count}).`,
  'characters-over': ({ cap }, lang) =>
    lang === 'es'
      ? `Los personajes usan ${cap.points} ptos, superando el tope del ${cap.capPct}% (${cap.capPoints} ptos).`
      : `Characters use ${cap.points} pts, over the ${cap.capPct}% cap (${cap.capPoints} pts).`,
  'regiments-min': ({ cap }, lang) =>
    lang === 'es'
      ? `Los regimientos sólo suman ${cap.points} ptos; se requiere al menos el ${cap.capPct}% (${cap.capPoints} ptos).`
      : `Regiments are only ${cap.points} pts; at least ${cap.capPct}% (${cap.capPoints} pts) is required.`,
  'warmachines-over': ({ cap }, lang) =>
    lang === 'es'
      ? `Las máquinas de guerra y carros usan ${cap.points} ptos, superando el tope del ${cap.capPct}% (${cap.capPoints} ptos).`
      : `War machines & chariots use ${cap.points} pts, over the ${cap.capPct}% cap (${cap.capPoints} pts).`,
  'monsters-over': ({ cap }, lang) =>
    lang === 'es'
      ? `Los monstruos usan ${cap.points} ptos, superando el tope del ${cap.capPct}% (${cap.capPoints} ptos).`
      : `Monsters use ${cap.points} pts, over the ${cap.capPct}% cap (${cap.capPoints} pts).`,
  'unit-max': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: ${onlyAllowedEs(p.unit.max)}, pero hay ${p.count} en la lista.`
      : `${un(p, lang)}: only ${p.unit.max} allowed, but ${p.count} are in the list.`,
  'unit-group-max': (p, lang) =>
    lang === 'es'
      ? `${p.labelEs}: ${onlyAllowedEs(p.max)} en el ejército, pero hay ${p.count} en la lista.`
      : `${p.labelEn}: only ${p.max} allowed in the army, but ${p.count} are in the list.`,
  'unit-ratio-max': (p, lang) =>
    lang === 'es'
      ? `${p.labelEs}: ${onlyAllowedEs(p.allowed)} (hay ${p.count} en la lista).`
      : `${p.labelEn}: only ${p.allowed} allowed (${p.count} in the list).`,
  'unit-requires': (p, lang) => {
    const explicit = lang === 'es' ? p.requiresLabelEs ?? p.requiresLabelEn : p.requiresLabelEn
    const reqText =
      explicit ??
      p.fallbackUnits.map((u) => (typeof u === 'string' ? u : unitName(u, lang))).join(' / ')
    if (p.asGeneral) {
      return lang === 'es' ? `${p.labelEs}: el General debe ser ${reqText}.` : `${p.labelEn}: the General must be ${reqText}.`
    }
    return lang === 'es'
      ? `${p.labelEs}: requiere ${reqText} en el ejército.`
      : `${p.labelEn}: requires ${reqText} in the army.`
  },
  'champion-no-regiment': (p, lang) => {
    // A champion of any regiment would list the whole army list: say nothing instead.
    const leads = p.leads.length > 6 ? '' : p.leads.map((u) => unitName(u, lang)).join(', ')
    return lang === 'es'
      ? `${un(p, lang)}: debe ir con un regimiento y no hay ninguno que pueda dirigir.${leads && ` Regimientos posibles: ${leads}.`}`
      : `${un(p, lang)}: must go with a regiment, and the army has none this champion can lead.${leads && ` Possible regiments: ${leads}.`}`
  },
  'champion-shares-regiment': (p, lang) => {
    const list = (units: UnitProfile[]) => units.map((u) => unitName(u, lang)).join(', ')
    return lang === 'es'
      ? `${list(p.champions)}: hay ${p.championCount} para ${p.regimentCount} ${p.regimentCount === 1 ? 'regimiento' : 'regimientos'} (${list(p.regiments)}). Cada regimiento lleva como máximo uno.`
      : `${list(p.champions)}: ${p.championCount} for ${p.regimentCount} ${p.regimentCount === 1 ? 'regiment' : 'regiments'} (${list(p.regiments)}). Each regiment can have only one.`
  },
  'champion-regiment-unset': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: elige qué regimiento dirige. Lleva el mismo equipo que su regimiento y todavía no está en su precio.`
      : `${un(p, lang)}: choose which regiment this champion leads. Its equipment is not in the price yet.`,
  'champion-mount-other-regiment': (p, lang) => {
    const regiments = p.regiments.map((u) => unitName(u, lang)).join(', ')
    return lang === 'es'
      ? `${un(p, lang)}: solo puede montar ${mountName(p.mount, lang)} si dirige: ${regiments}.`
      : `${un(p, lang)}: may ride a ${mountName(p.mount, lang)} only when leading: ${regiments}.`
  },
  'champion-mount-missing': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: debe montar ${mountName(p.mount, lang)}, como su regimiento (${unitName(p.regiment, lang)}).`
      : `${un(p, lang)}: must ride a ${mountName(p.mount, lang)}, like the regiment (${unitName(p.regiment, lang)}).`,
  'warband-too-small': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: necesita una hueste propia de al menos ${p.need} ptos. Las unidades de la lista que puede llevar suman ${p.have} ptos.`
      : `${un(p, lang)}: needs a host of at least ${p.need} pts. The units in the list this character may bring add up to ${p.have} pts.`,
  'warbands-shared': (p, lang) => {
    const warlords = p.warlords.map((u) => unitName(u, lang)).join(', ')
    return lang === 'es'
      ? `${warlords}: cada uno necesita su propia hueste, sin compartir unidades. Hacen falta ${p.need} ptos en total y hay ${p.have} ptos; las unidades no se pueden repartir para que a todos les llegue.`
      : `${warlords}: each needs a separate host, with no unit in two of them. They need ${p.need} pts in all and there are ${p.have} pts; the units cannot be split so that everyone has enough.`
  },
  'unknown-unit': (p, lang) =>
    lang === 'es'
      ? `Unidad desconocida "${p.unitId}" en la lista.`
      : `Unknown unit "${p.unitId}" in roster.`,
  'min-size': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: la unidad tiene ${p.size} miniaturas, por debajo del mínimo de ${p.minSize}.`
      : `${un(p, lang)}: unit has ${p.size} models, below the minimum of ${p.minSize}.`,
  'standard-required': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: la unidad debe incluir siempre un portaestandarte.`
      : `${un(p, lang)}: the unit must always include a standard bearer.`,
  'max-size': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: la unidad tiene ${p.size} miniaturas, por encima del máximo de ${p.maxSize}.`
      : `${un(p, lang)}: unit has ${p.size} models, above the maximum of ${p.maxSize}.`,
  'magic-items-noncharacter': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: sólo los personajes pueden portar objetos mágicos.`
      : `${un(p, lang)}: only characters may carry magic items.`,
  'magic-items-count': (p, lang) =>
    lang === 'es'
      ? `${holderName(p, lang)}: porta ${p.carried} objetos mágicos pero sólo puede llevar ${p.allowance}.`
      : `${holderName(p, lang)}: carries ${p.carried} magic items but may carry only ${p.allowance}.`,
  'magic-items-category': (p, lang) =>
    lang === 'es'
      ? `${holderName(p, lang)}: tiene ${p.count} objetos de tipo "${CATEGORY_LABEL.es[p.category]}" pero sólo puede llevar uno.`
      : `${holderName(p, lang)}: has ${p.count} "${CATEGORY_LABEL.en[p.category]}" items but may have only one.`,
  'magic-items-exclusive-group': (p, lang) =>
    lang === 'es'
      ? `${holderName(p, lang)}: un personaje sólo puede llevar ${p.group === 'crown' ? 'una corona' : 'un yelmo'}.`
      : `${holderName(p, lang)}: a character may carry only one ${p.group}.`,
  'magic-items-banner-bsb': (p, lang) =>
    lang === 'es'
      ? `${holderName(p, lang)}: sólo el Portaestandarte de Batalla puede portar un estandarte mágico.`
      : `${holderName(p, lang)}: only a Battle Standard Bearer may carry a magic standard.`,
  'magic-items-not-allowed': (p, lang) => {
    const item = magicItemName(p.item, lang)
    if (p.allowed.length === 0) {
      return lang === 'es'
        ? `${un(p, lang)}: no puede llevar más objetos mágicos que los suyos (${item} no está permitido).`
        : `${un(p, lang)}: may carry no magic items besides their own (${item} is not allowed).`
    }
    const list = p.allowed.map((i) => magicItemName(i, lang)).join(', ')
    return lang === 'es'
      ? `${un(p, lang)}: sólo puede llevar ${list}; ${item} no está permitido.`
      : `${un(p, lang)}: may only take ${list}; ${item} is not allowed.`
  },
  'magic-standard-not-allowed': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: esta unidad no puede llevar un estandarte mágico.`
      : `${un(p, lang)}: this unit may not carry a magic standard.`,
  'magic-standard-no-bearer': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: un estandarte mágico requiere que la unidad lleve un portaestandarte.`
      : `${un(p, lang)}: a magic standard requires a standard bearer in the unit.`,
  'magic-standard-invalid-item': (p, lang) => {
    const itemNm = p.item ? magicItemName(p.item, lang) : p.itemId
    return lang === 'es'
      ? `${un(p, lang)}: "${itemNm}" no es un estandarte mágico válido para esta unidad.`
      : `${un(p, lang)}: "${itemNm}" is not a valid magic standard for this unit.`
  },
  'god-standard-not-allowed': (p, lang) => {
    const item = magicItemName(p.item, lang)
    const mark = p.mark ? optionText(p.mark.name, lang) : p.item.godMark ?? ''
    if (p.access === 'warlord') {
      return lang === 'es'
        ? `${un(p, lang)}: ${item} sólo puede llevarse si el General tiene la ${mark}.`
        : `${un(p, lang)}: ${item} may only be carried if the General bears the ${mark}.`
    }
    if (p.access === 'own-god') {
      return lang === 'es'
        ? `${un(p, lang)}: sólo puede llevar el estandarte de su propio dios; ${item} es de otro dios.`
        : `${un(p, lang)}: may only carry its own god's standard; ${item} belongs to another god.`
    }
    return lang === 'es'
      ? `${un(p, lang)}: su lista de ejército no le permite llevar ${item}, un estandarte de los Dioses del Caos.`
      : `${un(p, lang)}: its army list does not allow ${item}, a Chaos god's standard.`
  },
  'options-exclusive-group': (p, lang) => {
    // Each exclusive option group needs a label AND a scope: a Mark of Chaos is
    // borne by one model, a chariot has several crewmen with a weapon each, and a
    // Troll unit's type (OLD-28) is a property of the whole unit, so they need
    // different sentences. A group that is not listed falls back to its raw id and
    // the per-model wording.
    const g = EXCLUSIVE_GROUP_LABEL[p.group]
    const what = g ? g[lang === 'es' ? 'es' : 'en'] : p.group
    if (g?.scope === 'unit') {
      return lang === 'es'
        ? `${un(p, lang)}: toda la unidad debe ser ${what} (hay ${p.count} seleccionados).`
        : `${un(p, lang)}: the whole unit must be ${what} (${p.count} selected).`
    }
    const crewman = g?.scope === 'crewman'
    return lang === 'es'
      ? `${un(p, lang)}: ${crewman ? 'cada tripulante' : 'una miniatura'} sólo puede portar ${what} (lleva ${p.count}).`
      : `${un(p, lang)}: ${crewman ? 'each crewman' : 'a model'} may carry only ${what} (carries ${p.count}).`
  },
  'mount-options-stale': (p, lang) => {
    const optNames = p.options.map((o) => optionText(o.name, lang)).join(', ')
    return lang === 'es'
      ? `${un(p, lang)}: las opciones "${optNames}" pertenecen a ${mountName(p.mount, lang)}, que no es su montura actual.`
      : `${un(p, lang)}: the options "${optNames}" belong to ${mountName(p.mount, lang)}, which is not its current mount.`
  },
  'option-requires-mount': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: ${optionText(p.option.name, lang)} sólo sirve a una miniatura montada — elige una montura o quita la opción.`
      : `${un(p, lang)}: ${optionText(p.option.name, lang)} is only for a mounted model — choose a mount or drop it.`,
  'option-one-per-army': (p, lang) =>
    lang === 'es'
      ? `${optionText(p.option.name, lang)}: el ejército sólo tiene uno, pero ${p.count} entradas lo llevan.`
      : `${optionText(p.option.name, lang)}: the army has only one, but ${p.count} entries take it.`,
  'option-general-only': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: ${optionText(p.option.name, lang)} es sólo para el General del ejército, y este personaje no es el General.`
      : `${un(p, lang)}: ${optionText(p.option.name, lang)} is only for the army General, and this character is not the General.`,
  'option-requires-option': (p, lang) =>
    lang === 'es'
      ? `${un(p, lang)}: ${optionText(p.option.name, lang)} necesita ${optionText(p.required.name, lang)} — elígelo o quita la opción.`
      : `${un(p, lang)}: ${optionText(p.option.name, lang)} needs ${optionText(p.required.name, lang)} — choose it or drop the option.`,
  'mount-required': (p, lang) => {
    const list = p.mounts.map((m) => mountName(m, lang)).join(' / ')
    return lang === 'es'
      ? `${un(p, lang)}: debe montar ${list}; elige una montura.`
      : `${un(p, lang)}: must ride ${list}; choose a mount.`
  },
  'mount-requires-option': (p, lang) => {
    const reqName = p.requiredOption ? optionText(p.requiredOption.name, lang) : p.requiredOptionId
    return lang === 'es'
      ? `${un(p, lang)}: ${mountName(p.mount, lang)} requiere ${reqName}.`
      : `${un(p, lang)}: ${mountName(p.mount, lang)} requires ${reqName}.`
  },
  'magic-items-unique': (p, lang) =>
    lang === 'es'
      ? `${magicItemName(p.item, lang)}: objeto mágico duplicado — cada objeto mágico es único y sólo puede incluirse una vez en el ejército (lo llevan ${p.count} personajes).`
      : `${magicItemName(p.item, lang)}: duplicate magic item — each magic item is unique and may appear only once per army (carried by ${p.count} characters).`,
}

/** Render one finding's message in the given language. */
export function ruleMessage<K extends RuleId>(rule: K, params: RuleParams[K], lang: Lang): string {
  return MESSAGES[rule](params, lang)
}

/** Turn a typed finding into the user-facing RuleViolation. */
export function toViolation(finding: Finding, lang: Lang): RuleViolation {
  return {
    severity: finding.severity,
    rule: finding.rule,
    message: ruleMessage(finding.rule, finding.params, lang),
    ...(finding.entryId !== undefined ? { entryId: finding.entryId } : {}),
  }
}
