import type { CommandGroupPricing, CommandModelPricing, EquipmentOption } from './types'

/**
 * Option-identity conventions — owned HERE, nowhere else.
 *
 * `standard` / `musician` are injected by `withCommandGroups` (armies/index.ts)
 * and the `wizard-l<N>` id shape is shared by every army file's wizard-level
 * options. Any module that needs to recognise one of these identities imports
 * the helpers below; never re-state the literal or the prefix at a call site.
 */
export const STANDARD_BEARER_ID = 'standard'
export const MUSICIAN_ID = 'musician'
const WIZARD_LEVEL_PREFIX = 'wizard-l'
/** True for the mutually-exclusive wizard-level upgrade options. */
export function isWizardLevelId(optionId: string): boolean {
  return optionId.startsWith(WIZARD_LEVEL_PREFIX)
}
/** Numeric level of a `wizard-l<N>` option id, or undefined for other options. */
export function wizardLevelOf(optionId: string): number | undefined {
  return isWizardLevelId(optionId) ? Number(optionId.slice(WIZARD_LEVEL_PREFIX.length)) : undefined
}

/** Wizard level upgrades — choose at most one (UI enforces). Cumulative points + item slots. */
export const WIZARD_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2', pointsPerModel: 35, magicItemSlotsDelta: 1 },
  { id: 'wizard-l3', name: 'Wizard Level 3', pointsPerModel: 70, magicItemSlotsDelta: 2 },
  { id: 'wizard-l4', name: 'Wizard Level 4', pointsPerModel: 105, magicItemSlotsDelta: 3 },
]

/** Per-model equipment upgrades (cost multiplied by unit size). */
export const SHIELD: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 1 }

/**
 * Command group — flat per-unit upgrades available to most regiments.
 *
 * In Warhammer 4th/5th edition a unit's standard bearer and musician each cost
 * DOUBLE a rank-and-file model, counting that model's equipment: "Include the
 * cost of all of the equipment for a rank and file member of the unit before
 * doubling it" (FAQ 1996 §3.3/§3.5, citing Warhammer Armies p.2). They are
 * therefore declared with `timesModelCost` and priced from the entry's current
 * selection by `unitOptionCost` — `pointsPerModel` stays 0 and must not be read.
 *
 * This is the default. A regiment whose army list prints another price (Chaos
 * Warriors at one model, Reino del Caos p.103) declares it as `commandGroup`
 * and gets the same ids from `commandOptions` below.
 *
 * There is NO unit-champion option — champions are separate paladin / hero /
 * commander character entries bought from the Characters allowance. The
 * exception is a unit whose own page offers a non-character officer, declared
 * on that unit (the Chaos Marauders', Horsemen's and Hounds' `officer`, OLD-76).
 *
 * A chariot gets NO command group: it carries its standard itself and its cost
 * is expressly not doubled — "el valor del estandarte deberá añadirse al del
 * carruaje, pero el valor del carruaje no deberá duplicarse" (Magia printed
 * 42). That book rule outranks the 1996 FAQ §5.1.4 answer, which prices a
 * chariot standard bearer at double the whole chariot. See CITATIONS.md.
 */
export const COMMAND_OPTIONS: EquipmentOption[] = [
  { id: STANDARD_BEARER_ID, name: 'Standard Bearer', pointsPerModel: 0, timesModelCost: 2, flat: true },
  { id: MUSICIAN_ID, name: 'Musician', pointsPerModel: 0, timesModelCost: 2, flat: true },
]

/**
 * The command-group options for a regiment: the default `COMMAND_OPTIONS`, or
 * the same two ids priced by the regiment's own `commandGroup` rule. A piece
 * the rule leaves out keeps its default option. A printed price with a
 * `plusOptionId` reuses `timesTrooperCost` at a multiplier of one: the price,
 * plus that option's per-model points when the entry buys it.
 */
export function commandOptions(pricing: CommandGroupPricing | undefined): EquipmentOption[] {
  if (!pricing) return COMMAND_OPTIONS
  const perPiece: Record<string, CommandModelPricing | undefined> =
    'timesModelCost' in pricing || 'points' in pricing
      ? { [STANDARD_BEARER_ID]: pricing, [MUSICIAN_ID]: pricing }
      : { [STANDARD_BEARER_ID]: pricing.standardBearer, [MUSICIAN_ID]: pricing.musician }
  return COMMAND_OPTIONS.map((option) => {
    const price = perPiece[option.id]
    return price ? pricedCommandOption(option, price) : option
  })
}

function pricedCommandOption({ id, name, flat }: EquipmentOption, pricing: CommandModelPricing): EquipmentOption {
  const price: Partial<EquipmentOption> =
    'timesModelCost' in pricing
      ? { timesModelCost: pricing.timesModelCost }
      : pricing.plusOptionId
        ? { timesTrooperCost: { multiplier: 1, points: pricing.points, withOptionId: pricing.plusOptionId } }
        : { pointsPerModel: pricing.points }
  return { id, name, flat, pointsPerModel: 0, ...price }
}
