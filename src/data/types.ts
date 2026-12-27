import type { KitItem } from './equipmentList'
// Core domain types for the 5th Edition army builder.

/** Battlefield role — drives the 5th edition percentage composition rules. */
export type UnitRole = 'character' | 'regiment' | 'monster' | 'warmachine' | 'chariot'

/** Standard characteristic profile. */
export interface StatLine {
  M: number
  WS: number
  BS: number
  S: number
  T: number
  W: number
  I: number
  A: number
  Ld: number
}

/** The nine characteristic columns, in the order the books print them. */
export const STAT_KEYS: ReadonlyArray<keyof StatLine> = ['M', 'WS', 'BS', 'S', 'T', 'W', 'I', 'A', 'Ld']

/**
 * Non-numeric tokens a book prints in characteristic columns, keyed by column.
 * A note REPLACES the numeric value in every renderer. `StatLine` stays numeric
 * — see the doc on `UnitProfile.statNotes` for why.
 */
export type StatNotes = Partial<Record<keyof StatLine, string>>

/**
 * Character rank determines how many magic items the model may carry (5th ed
 * limits by COUNT, not points). See research/magic-items-5e.md.
 */
export type CharacterRank =
  | 'champion' // 1 item
  | 'hero' // 2 items
  | 'lord' // 3 items
  | 'wizard1' // 1 item
  | 'wizard2' // 2 items
  | 'wizard3' // 3 items
  | 'wizard4' // 4 items

/**
 * A regiment's own price for one command model:
 * - `{ timesModelCost }`: that many fully equipped rank-and-file models. Chaos
 *   Warriors and Knights pay one, "el mismo valor en puntos que un guerrero
 *   normal" (Reino del Caos p.103).
 * - `{ points, plusOptionId? }`: a printed price, plus the price of that unit
 *   option once when the entry buys it. Mounted Daemonettes pay 70 + their
 *   Steed's 25 = 95 (Reino del Caos p.117).
 */
export type CommandModelPricing = { timesModelCost: number } | { points: number; plusOptionId?: string }

/**
 * A regiment's own price for its command group: one `CommandModelPricing` for
 * both the standard bearer and the musician, or one per piece when the book
 * prices only one of them. A piece left out keeps the default double. The
 * Dragon Princes' standard bearer costs one Prince, "no el doble como es
 * habitual", and the book says nothing of the musician (Altos Elfos p.75).
 */
export type CommandGroupPricing =
  | CommandModelPricing
  | { standardBearer?: CommandModelPricing; musician?: CommandModelPricing }

/** A per-model equipment choice (e.g. shield +1) or a character upgrade. */
export interface EquipmentOption {
  id: string
  name: string
  /** Points added per model, unless `flat` is set (then added once per unit). */
  pointsPerModel: number
  /**
   * When true the cost is a flat per-unit charge (e.g. command group, battle
   * standard) rather than multiplied by the number of models.
   *
   * `perCrewman` already implies a per-ENTRY charge, so `flat` is redundant
   * (and ignored) on such an option — both land in the same per-entry bucket.
   */
  flat?: boolean
  /**
   * The option costs this multiple of ONE fully-equipped rank-and-file model
   * — base points plus every per-model option the unit has actually bought —
   * instead of a fixed `pointsPerModel`. Used by the command group, which the
   * rules price as extra miniatures rather than as a fixed upgrade:
   *
   *   "A unit standard bearer costs double the points of a normal figure in
   *    the unit […] Include the cost of all of the equipment for a rank and
   *    file member of the unit before doubling it." — FAQ 1996 §3.3/§3.5,
   *    citing Warhammer Armies p.2. For a chariot the same doubling applies to
   *    "the cost of the whole chariot" (§5.1.4).
   *
   * The cost therefore depends on the entry's current selection, so it can
   * only be read through `unitOptionCost` — never off `pointsPerModel`, which
   * such an option leaves at 0.
   */
  timesModelCost?: number
  /** Some upgrades (e.g. wizard level, battle standard) change the magic-item allowance. */
  magicItemSlotsDelta?: number
  /** Human-readable description of the option's in-game effect (shown via the ⓘ control). */
  description?: string
  /** Spanish description. Falls back to `description`. */
  descEs?: string
  /**
   * Options sharing one `exclusiveGroup` are mutually exclusive on a single model
   * (e.g. the four Marks of Chaos: at most one per character). Validated as rule
   * `options-exclusive-group` (warning).
   */
  exclusiveGroup?: string
  /**
   * Only a mounted model may use this option — e.g. a Chaos character's
   * cavalry lance, "en el caso que se trate de una miniatura a caballo"
   * (Reino del Caos pp.100-102). Any mount satisfies it: the entry's chosen
   * `mountId`, or a regiment's fixed `mount`. Validated as rule
   * `option-requires-mount` (warning).
   */
  requiresMount?: boolean
  /**
   * The army has only one of these (OLD-73): the Dwarf Throne of Power, which
   * Thorgrim's page and the generic General's page both offer (Enanos pp.83,
   * 94). Two entries carrying it raise `option-one-per-army` (warning). Options
   * are matched by id, so every unit's copy of the option must set it.
   */
  onePerArmy?: boolean
  /**
   * Only the army General may take this option (OLD-73): "Si el General es el
   * Alto Rey de los Enanos, podrá entrar en combate sobre el Trono del Poder"
   * (Enanos p.83). On an entry that is not the General it raises
   * `option-general-only` (warning).
   */
  onlyAsGeneral?: boolean
  /**
   * The option needs another option of the same unit (OLD-73): the Paymaster's
   * bodyguard standard bearer, musician, shields and extra bodyguards all need
   * the bodyguard retinue they belong to (Mercenarios p.28). The picker keeps
   * the option disabled until the other is bought (a toggle ticked, or a counted
   * option with a count above zero); a saved roster that holds it without the
   * other raises `option-requires-option` (warning).
   */
  requiresOptionId?: string
  /**
   * The option costs `multiplier` times one trooper of a retinue that is not the
   * entry itself (OLD-73): "each costing double the points of a normal trooper"
   * (Mercenarios p.28, the Paymaster's bodyguard at 12 points, +1 for a
   * shield). The trooper costs `points`, plus the price of `withOptionId` when
   * that option is bought at all (a toggle ticked, or a counted option with a
   * count above zero), so the cost follows the shield choice. Like
   * `timesModelCost`, read it only through `unitOptionCost`. `commandOptions`
   * also builds one at a multiplier of one for a printed command-group price
   * plus a mount (`CommandGroupPricing`).
   */
  timesTrooperCost?: { multiplier: number; points: number; withOptionId: string }
  /**
   * A unit officer who carries the unit's kit at the unit's price (OLD-76):
   * the Marauders' Chaos Warrior "debe estar armado y equipado exactamente
   * igual que su unidad (por el mismo coste)", +21 (Reino del Caos p.104). The
   * cost is `pointsPerModel` plus the per-model equipment the entry has bought;
   * per-entry options (the command group, the officer's own extras) are left
   * out. One model, so the option must be `flat` (enforced by
   * `assertArmyIntegrity`). Read it only through `unitOptionCost`.
   */
  withUnitKit?: boolean
  /**
   * On any crewed host — a chariot `MountOption` or a chariot / war-machine
   * `UnitProfile` — the cost is `pointsPerModel` × the host's CURRENT crew count
   * (its `baseCrew` + one per selected `addsCrewman` option), e.g. chariot crew
   * shields priced per crewman (O&G p.88). This is a per-ENTRY charge: never
   * multiplied by unit size, so `flat` is redundant alongside it. The host MUST
   * declare `baseCrew` (enforced by `assertArmyIntegrity`) — without it the rate
   * would silently multiply by zero. Meaningless on a `role: 'regiment'` unit,
   * whose models are not crew; integrity rejects that too.
   */
  perCrewman?: boolean
  /**
   * On any crewed host (see `perCrewman`): selecting this option adds one
   * crewman (e.g. a chariot's "3rd crewman"), raising the basis for
   * `perCrewman` costs.
   */
  addsCrewman?: boolean
  /**
   * When set, selecting this option REPLACES the unit's base statLine with this
   * full profile (not a delta) — e.g. O&G shaman wizard levels, where the book
   * gives each level its own row (p.81). Resolved by `effectiveStatLine`.
   */
  statLine?: StatLine
  /**
   * Bought N times (OLD-63): Orion's hunting hounds, "+5 puntos por cada
   * Mastín, tantos como se desee" (Elfos Silvanos p.71). Priced
   * `pointsPerModel × N` once per entry, never multiplied by unit size. The
   * count lives in `RosterEntry.optionCounts`; a counted option is never in
   * `optionIds`. Unit options of a non-regiment only, and never alongside
   * `flat`, `perCrewman` or `timesModelCost` (enforced by `assertArmyIntegrity`).
   */
  counted?: boolean
  /**
   * Buying this makes the model a wizard (a daemon's Master of Sorcery, Reino del
   * Caos p.68). A unit with such options casts nothing until it buys one, so its
   * lores stay hidden: read them through `availableLores`.
   */
  makesWizard?: boolean
  /** Highest count a `counted` option allows. Undefined = no cap. */
  maxCount?: number
  /**
   * Display-only profiles of the models this option brings (OLD-71): Orion's
   * Hunting Hound (Elfos Silvanos p.71), the Throne of Power's bearers (Enanos
   * p.83). Shown beneath the unit's statLine, like `UnitProfile.profiles`, only
   * while the option is bought: ticked, or a `counted` option with a count of
   * one or more. Read through `shownProfiles`. Unit options only.
   */
  profiles?: ProfileBlock[]
}

/**
 * A rideable mount a character may take. In 5th ed the mount's cost is added to
 * the character and the pair counts toward the Characters % allowance (it is not
 * a separate roster entry). One mount per character — selection is mutually
 * exclusive via `RosterEntry.mountId`.
 */
export interface MountOption {
  id: string
  name: string
  nameEs?: string
  /** Flat points added to the character entry when this mount is chosen. */
  points: number
  /**
   * The mount's own characteristic profile, shown beneath the rider's.
   * Partial: a column the book prints as a token lives in `statNotes` instead
   * and is absent here. `assertArmyIntegrity` requires every one of the nine
   * columns to be accounted for by one or the other.
   */
  statLine?: Partial<StatLine>
  /** Book tokens for this mount's columns — see `UnitProfile.statNotes`. */
  statNotes?: StatNotes
  /** Spanish overrides for `statNotes`, per column. See `UnitProfile.statNotesEs`. */
  statNotesEs?: StatNotes
  specialRules?: string[]
  /**
   * Option id the rider must also have for this mount to be legal — e.g. a
   * daemonic mount requires the matching Mark of Chaos. Validated as rule
   * `mount-requires-option` (warning).
   */
  requiresOption?: string
  /**
   * A regiment champion rides this only while he leads one of these regiments,
   * and then must, unless his page says he may (`optional`: the Undead Paladins,
   * No Muertos p.80).
   */
  withRegiments?: { ids: string[]; optional?: true }
  /**
   * Selectable add-ons for this mount (e.g. a chariot's extra crew, crew shields
   * or scythed wheels). Selections live in the entry's shared `optionIds`, so
   * every option id must be unique across the unit's whole option namespace.
   * Charged once per entry (never multiplied by unit size); `perCrewman`
   * options are multiplied by the mount's current crew count instead.
   */
  options?: EquipmentOption[]
  /**
   * Number of crewmen the mount comes with (chariots: 2) — the basis for
   * `perCrewman` option costs before any `addsCrewman` selections.
   */
  baseCrew?: number
  /**
   * Extra display-only profile rows (crew / draught beasts / chassis), rendered
   * beneath the rider's statLine like a chariot unit's `profiles`. Their cost is
   * already baked into `points`.
   */
  profiles?: ProfileBlock[]
}

/**
 * A read-only extra characteristic profile shown beneath a unit's main statLine
 * — e.g. a chariot's crew / chassis / draught beasts, or a special character's
 * fixed (non-selectable) mount. Display-only: its cost is already baked into the
 * unit's points, so it never changes the entry total.
 */
export interface ProfileBlock {
  name: string
  nameEs?: string
  /** Partial: a chariot chassis only has T/W; absent stats render as "–". */
  statLine: Partial<StatLine>
  /**
   * Book tokens for this profile's columns — see `UnitProfile.statNotes`.
   * Unlike a unit or a mount, a `ProfileBlock` is NOT required to account for
   * all nine columns: a chariot chassis legitimately prints only some of them
   * and renders "–" for the rest.
   */
  statNotes?: StatNotes
  /** Spanish overrides for `statNotes`, per column. See `UnitProfile.statNotesEs`. */
  statNotesEs?: StatNotes
  specialRules?: string[]
}

/**
 * A magic item the character's own book page always gives him (OLD-63). Locked
 * on every entry: the engine treats it as carried whether or not its id is in
 * `entry.magicItemIds`, so saved rosters need no migration and a roster that
 * already ticked it by hand is not charged twice. It counts toward the
 * character's allowance and army-wide uniqueness like a picked item.
 */
export interface FixedMagicItem {
  /** Item id in the army's pool. */
  id: string
  /** This character's page price, when it differs from the item card. The card keeps its price for everyone else. */
  points?: number
  /**
   * The price this row shows while the unit's option `pointsOptionId` is ticked on the entry
   * (OLD-70). Stürmjarl's card-price option moves the two rows to the item-card prices and costs 0.
   */
  pointsWithOption?: number
  /** The option that switches the row to `pointsWithOption`. Must exist on the unit (integrity.ts). */
  pointsOptionId?: string
  /** The printed headline already contains the item: carried and locked, adds 0 on top of pointsPerModel. */
  included?: boolean
}

/**
 * A fixed, priced extra that is not a magic item: a chariot, an always-ridden
 * monster, a companion, a rune group (OLD-63). Charged on every entry, shown as
 * a locked "Fixed equipment" list and exported. Any statline stays in the
 * display-only `profiles`; this carries only the cost.
 */
export interface FixedExtra {
  id: string
  name: string
  /** Spanish name. Falls back to `name`. */
  nameEs?: string
  points: number
  /**
   * The extra is one magic item and takes one slot of the character's allowance
   * (OLD-69): a Dwarf rune group is one runic item, and runic items are magic
   * items under the max-items table (Enanos p.24 and p.80).
   */
  magicItem?: boolean
  /**
   * Pool items this extra embodies, for army-wide uniqueness only (OLD-69): the
   * master runes on a rune group (Enanos p.24, Law 4). They are not carried
   * items, so they cost nothing and raise no per-entry finding.
   */
  uniqueItemIds?: string[]
  /**
   * What kind of magic item the extra is, when a character can carry only one of
   * that kind: weapon runes are his magic weapon, defence runes his magic armour.
   */
  category?: MagicItemCategory
}

/** The host a Chaos warlord must bring. */
export interface Warband {
  /** The units that may form it. */
  units: string[]
  /** With one of these Marks, only these units (a Daemon Prince's own god's daemons). */
  unitsByMark?: Record<string, string[]>
  /** A named character's page prints the points; anyone else needs his own cost. */
  min?: number
  /** One of these may join, as long as one of `units` is there (Archaon). */
  plusOneOf?: string[]
  /** Needs a host only while one of these is the General: else he is an ally summoned without one (p.97). */
  onlyIfGeneral?: string[]
}

export interface UnitProfile {
  id: string
  name: string
  /** Spanish name (from the original Spanish army book). Falls back to `name`. */
  nameEs?: string
  role: UnitRole
  /** Per-model cost for regiments; total base cost for single-model entries. */
  pointsPerModel: number
  /**
   * Partial: a column whose book value is a token lives in `statNotes` instead
   * and is absent here. `assertArmyIntegrity` requires all nine columns to be
   * accounted for between the two, so an omission can never be silent.
   */
  statLine?: Partial<StatLine>
  /**
   * Non-numeric tokens this unit's book row prints in place of a number — the
   * Chaos Spawn's "5D6" Movement and "1D6" Attacks (Reino del Caos printed
   * p.90), the Berserker's "2-10" artillery-dice Attacks (Norsca), the Night
   * Goblin Fanatic's "Especial" Weapon Skill (O&G printed p.66).
   *
   * `StatLine` stays `number` on purpose. A token affects no points and no
   * validation — nothing in the rules engine does arithmetic on it — so this is
   * a DISPLAY-ONLY channel rather than a widening of the type every rule,
   * points calculation and summary reads. Widening `StatLine` itself would push
   * a string case into code that has no meaningful answer for it.
   *
   * Every renderer must show the note INSTEAD of the numeric value; the column
   * therefore stays absent from `statLine` rather than carrying an invented
   * number beside its note. `statCell` in rules/entryView.ts is the single
   * statement of that rule — the editor's stat strip and the plaintext export
   * both go through it, so the screen and the export cannot disagree about what
   * the book prints.
   */
  statNotes?: StatNotes
  /**
   * Spanish overrides for `statNotes`, merged over it per column (the same
   * fallback convention as `nameEs` / `descEs`): `statNotes` holds the English
   * rendering and this names only the columns whose token is a WORD rather than
   * a dice expression — "Sp" → "Esp", "Special" → "Especial". Resolved by
   * `resolveStatNotes` in rules/entryView.ts.
   */
  statNotesEs?: StatNotes
  minSize?: number
  maxSize?: number
  /** Character-only fields. */
  isCharacter?: boolean
  characterRank?: CharacterRank
  canBeGeneral?: boolean
  /**
   * The page makes him the army General whenever he is taken (OLD-71): "Si un
   * ejército incluye a Archaon éste será su General" (Paladines del Caos p.16).
   * An entry of this unit that is not the General raises `must-be-general`
   * (error). Needs a character who may be the General (integrity.ts).
   */
  mustBeGeneral?: boolean
  canBeBSB?: boolean
  /** True for units that ARE the army Battle Standard Bearer inherently (the
   *  dedicated battle-standard character units). Such an entry may carry a magic
   *  banner without the per-entry isBSB toggle. See FAQ v2.20 §23.2. */
  isBSB?: boolean
  /** The army Battle Standard Bearer while this entry is the General, at no extra
   *  cost: Lord Mazdamundi's Sunburst Standard of Hexoatl "will be the army's
   *  battle standard" when he leads the army (Hombres Lagarto p.87, OLD-74).
   *  Counts toward `multiple-bsbs` only while `RosterEntry.isGeneral` is set. */
  bsbAsGeneral?: boolean
  /** Flat points a `canBeBSB` character pays to act as the army Battle Standard
   *  Bearer (charged by `entryPoints` while `RosterEntry.isBSB` is set). Only
   *  set where the unit's own book entry prints the surcharge — e.g. Ludwig
   *  Schwartzhelm's "+50 pts". Its presence is also what offers the per-entry
   *  BSB toggle in the editor; a `canBeBSB` unit without it gets no toggle. */
  bsbPoints?: number
  /**
   * A magic banner this character carries as the army Battle Standard Bearer
   * does not use one of his magic-item slots (OLD-73): the Slann General's
   * "it will not count as one of the General's magic items" (Hombres Lagarto
   * p.73). Read by `usedMagicItemSlots` while the entry is both the General and the BSB. The
   * banner still pays its points and still counts toward army uniqueness and
   * the one-banner limit. Needs `canBeBSB` (integrity.ts).
   */
  bsbBannerFree?: boolean
  /**
   * Named "special character" (e.g. Zhatan, Grombrindal). Display-only: they
   * still count under their `role` for composition. When omitted it is inferred
   * from a `specialRules` entry beginning with "Special character".
   */
  isSpecialCharacter?: boolean
  /** 0-X availability: max number of entries of this unit allowed (undefined = unlimited). */
  max?: number
  /**
   * Character units whose entry, when it is the General, lifts `max` entirely
   * (Reino del Caos p.118: one unit of Harpies, any number if the General is a
   * Beastman Warlord). Needs `max` (integrity.ts).
   */
  maxLiftedByGeneral?: string[]
  /**
   * A regiment champion: the units he may lead. He needs one of them to himself,
   * whoever else could lead it (`rules/champions.ts`).
   */
  leads?: string[]
  /**
   * A Chaos warlord: he must bring a host of his own, worth at least what he
   * costs (Reino del Caos pp.96-117). See `rules/warbands.ts`.
   */
  warband?: Warband
  /**
   * With `leads`: he is "armado y equipado de la misma forma que el regimiento"
   * and pays Equipment List prices for it (`rules/championKit.ts`). Without it
   * his page arms him: a special character, a daemon, an Undead Paladin.
   */
  takesRegimentKit?: true
  /**
   * On a regiment such a champion leads: the kit that comes in the regiment's own
   * price, which he has to buy. What its options add is worked out from them.
   */
  championKit?: KitItem[]
  /**
   * With `leads`: any number may lead the same regiment. Slayer Paladins only,
   * "una excepción a la regla normal" (Enanos p.84). Enough of them are a unit by
   * themselves (p.79).
   */
  sharesRegiment?: true
  /** When true, the regiment may NOT take a command group (e.g. Harpies). */
  noCommand?: boolean
  /**
   * A monster that forms units of several models (Reino del Caos p.118: "Los
   * monstruos que forman regimientos"): the entry has a size, per-model prices
   * and a command group, and still counts toward Monsters. Read it through
   * `hasUnitSize`. Monsters only (enforced by `assertArmyIntegrity`).
   */
  formsUnits?: boolean
  /**
   * How this unit's army list prices its standard bearer and musician, when
   * it departs from the default of double an equipped rank-and-file model.
   * `withCommandGroups` turns it into the two options; never hand-add them.
   * Only on a unit with a size (`hasUnitSize`), and never with `noCommand`
   * (enforced by `assertArmyIntegrity`).
   */
  commandGroup?: CommandGroupPricing
  /**
   * True when this regiment's standard bearer may carry a **magic standard** —
   * only units the army list allows may take one (Warhammer Magia p.42).
   * There is deliberately no points cap: every 5th-ed army list prices the
   * standard at "el valor en puntos indicado en la carta". See CITATIONS.md.
   * Normally derived from `specialRules` by `withMagicStandards` in armies/index.
   */
  magicStandard?: boolean
  /**
   * What share of a banner's card value this unit pays for its magic standard,
   * when the army list discounts it. The Dragon Princes pay half, "por la mitad
   * del coste habitual indicado en la carta" (Altos Elfos p.75). Absent means the
   * full value. Read the price only through `magicStandardPoints`. Only on a unit
   * with `magicStandard`, above 0 and at most 1 (enforced by `assertArmyIntegrity`).
   */
  magicStandardPriceFactor?: number
  /**
   * True when the army list makes this regiment always take its standard bearer:
   * the Dragon Princes "deben incluir siempre un portaestandarte" (Altos Elfos
   * p.75). The Muster Check warns while the entry lacks one. Only on a unit with
   * a command group (enforced by `assertArmyIntegrity`).
   */
  standardRequired?: boolean
  /**
   * Which Chaos gods' standards (a `MagicItem` with `godMark`) this unit or
   * Battle Standard Bearer may carry; absent means none (Reino del Caos p.60:
   * only "si lo permite la lista de ejército"). Validated as
   * `god-standard-not-allowed` (warning). See GodStandardAccess.
   */
  godStandards?: GodStandardAccess
  /**
   * The Mark of Chaos a character always bears, as the option id of that Mark
   * (`'mark-khorne'`…): a greater daemon or a named character of one god. He
   * counts as bearing it wherever the rules ask for that Mark. Characters only;
   * a daemon unit's god is in its `godStandards`.
   */
  godMark?: string
  specialRules?: string[]
  options?: EquipmentOption[]
  /** Rideable mounts the character may take (mutually exclusive — one at most). */
  mounts?: MountOption[]
  /**
   * The character always rides one of his `mounts` (OLD-71): "Imrik siempre
   * monta un Dragón" (Altos Elfos p.94). A new entry starts on `mounts[0]`, the
   * selector offers no "on foot" choice, and an entry without one of them (a
   * roster saved before the flag) raises `mount-required` (warning).
   */
  mountRequired?: boolean
  /**
   * Cavalry: the steed every model in this regiment rides. When set, the unit's
   * own `statLine` is the RIDER and this is the mount's profile — the UI renders
   * them as two labelled rows (rider on top, mount beneath). Display-only: the
   * mount's cost is already baked into `pointsPerModel`.
   */
  mount?: ProfileBlock
  /**
   * Lore(s) of magic this wizard may choose from (ids into MAGIC_LORES). Multi
   * element = the army book offers a choice ("Battle or High Magic"). Absent for
   * non-casters. Informational only — does not affect points or validation.
   */
  lores?: string[]
  /**
   * Number of crewmen the unit comes with (chariots: 2) — the basis for
   * `perCrewman` option costs before any `addsCrewman` selections.
   */
  baseCrew?: number
  /**
   * Overrides the magic-item allowance the character's rank would give, for the
   * rare entry whose own army-list box grants a different number. Option
   * `magicItemSlotsDelta` values still apply on top. Chaos Dwarfs printed p.63
   * gives Zhatan, a Commander, four items where the chart gives a lord three.
   */
  magicItemSlots?: number
  /**
   * The only pool items the player may pick for this character, when his page
   * forbids any other (OLD-69). `[]` means none beyond his `fixedMagicItems`.
   * Undefined = the usual free choice. Picking anything else raises
   * `magic-items-not-allowed`, and the editor greys the item out.
   */
  allowedMagicItems?: string[]
  /**
   * Extra display-only profiles shown beneath the main statLine: a chariot's
   * crew / chassis / draught beasts, or a special character's fixed mount.
   */
  profiles?: ProfileBlock[]
  /**
   * Magic items this character's own page always gives him, each priced on top
   * of `pointsPerModel` unless `included` (OLD-63). Characters only.
   */
  fixedMagicItems?: FixedMagicItem[]
  /**
   * Priced extras the page always charges that are not magic items: a chariot,
   * a monster always ridden, a companion, a rune group (OLD-63), or the captain of
   * a Regiment of Renown. Characters and units with a size only.
   */
  fixedExtras?: FixedExtra[]
  /**
   * The player may leave out any of this character's `fixedMagicItems` and magic
   * `fixedExtras`: the Dwarf book prices them apart "para que puedan cambiarse o
   * no emplearse tales objetos si el jugador así lo prefiere" (Enanos p.81). What
   * is left out costs nothing and frees its slot (`RosterEntry.leftOutIds`).
   */
  fixedItemsOptional?: true
  /**
   * A fixed companion of this character who carries magic items of his own
   * (OLD-72): Niblit, Grom's goblin (Orcos y Goblins p.91: "Niblit puede llevar
   * un único objeto mágico"). He is not a roster entry; his picks live in
   * `RosterEntry.companionMagicItemIds`. He has his own `slots`, his own
   * restricted-category and crown/helm counts, and shares only the army-wide
   * uniqueness pool. `isBSB` lets him carry a magic banner (FAQ v2.20 §23.2).
   * One companion per unit.
   */
  companionMagicItems?: CompanionMagicItems
}

/** The magic-item slot of a character's fixed companion (OLD-72). */
export interface CompanionMagicItems {
  name: string
  /** Spanish name. Falls back to `name`. */
  nameEs?: string
  /** How many magic items he may carry. */
  slots: number
  /** He is the army's Battle Standard Bearer, so a magic banner is legal for him. */
  isBSB?: boolean
}

export interface CompositionRules {
  /** Characters may use up to this % of the total points (5th ed: 50). */
  maxCharactersPct: number
  /** At least this % must be regiments (5th ed: 25). */
  minRegimentsPct: number
  /** War machines (and chariots) may use up to this % (5th ed: 25). */
  maxWarMachinesPct: number
  /** Monsters may use up to this % (5th ed: 25). */
  maxMonstersPct: number
  /** Army must include a General (5th ed: true). */
  requiresGeneral: boolean
}

export type MagicItemCategory =
  | 'weapon'
  | 'armour'
  | 'shield'
  | 'ward'
  | 'banner'
  | 'boundSpell'
  | 'talisman'
  | 'enchanted'
  | 'arcane'
  | 'other'

export interface MagicItem {
  id: string
  name: string
  /** Spanish name. Falls back to `name`. */
  nameEs?: string
  category: MagicItemCategory
  points: number
  description?: string
  /** Spanish description. Falls back to `description`. */
  descEs?: string
  /** Army ids this item is restricted to (undefined/empty = common to every army). */
  restrictedTo?: string[]
  /** True for items unique to named special characters — consultable but not freely selectable. */
  special?: boolean
  /**
   * True for the documented exceptions to army-wide uniqueness (Dispel Scrolls,
   * Chaos Armour, Familiars). Undefined/false = the item is unique and may
   * appear only once per army. See the Magic supplement p.33.
   */
  duplicable?: boolean
  /**
   * Head-slot exclusivity group. A character may wear at most one 'crown' and at
   * most one 'helm' (one of each is allowed). See FAQ v2.20 §19.5.
   */
  exclusiveGroup?: 'crown' | 'helm'
  /**
   * A Chaos god's standard (Reino del Caos p.60): the option id of that god's
   * Mark (`'mark-khorne'`…). Who may carry it is the carrier's `godStandards`.
   */
  godMark?: string
}

/**
 * Who may carry a Chaos god's standard (Reino del Caos p.60):
 * - `'warlord'`: the standard of the god whose Mark the General bears ("el
 *   estandarte mágico del dios de su Señor de la Guerra").
 * - `'any'`: any of them (Beastmen and Minotaurs, "favorecidos por cualquiera
 *   de los cuatro Dioses del Caos").
 * - `{ mark }`: only that god's (a daemon unit, "un estandarte de su propio dios").
 */
export type GodStandardAccess = 'warlord' | 'any' | { mark: string }

export interface SelectionRules {
  /**
   * Caps on the COMBINED count of several unit variants the army book treats as
   * a single 0-N slot (e.g. all Runesmith ranks together; either Battle Standard
   * variant). Per-unit `max` cannot express this. Validated as `unit-group-max`.
   */
  unitGroupCaps?: {
    ids: string[]
    max: number
    labelEn: string
    labelEs: string
  }[]
  /**
   * Ratio caps: the maximum count of `unitId` is derived from the points limit
   * and/or the number of other qualifying entries in the roster. Validated as
   * rule `unit-ratio-max` (warning).
   */
  ratioCaps?: {
    /** The capped unit (the entry whose count is limited). */
    unitId: string
    labelEn: string
    labelEs: string
    /** When true, sum entry sizes (models) instead of counting entries. */
    countModels?: boolean
    /** Adds floor(pointsLimit / perPoints) to the limit. Inactive when pointsLimit === 0. */
    perPoints?: number
    /** Adds multiplier × (qualifying entry count) to the limit. */
    perUnit?: {
      /** Unit ids whose entries are counted toward the limit. */
      ids: string[]
      /** Default 1. (e.g. 2 for "up to 2 per regiment".) */
      multiplier?: number
      /** Only count entries with size ≥ minSize (default: count every entry). */
      minSize?: number
      /** When true, sum entry sizes (models) instead of counting entries. */
      countModels?: boolean
    }
    /** Lower bound — the army is always entitled to at least this many. */
    floor?: number
    /** Hard ceiling regardless of the computed limit. */
    absoluteMax?: number
  }[]
  /**
   * Prerequisites: `unitId` may only be included when at least one of
   * `requiresAnyOf` is also present in the roster. Validated as rule
   * `unit-requires` (warning).
   */
  dependencies?: {
    unitId: string
    requiresAnyOf: string[]
    labelEn: string
    labelEs: string
    /**
     * Also satisfied if any CHARACTER entry has this option id selected (e.g. a
     * Chaos god Mark). Lets a dependency be met by an option choice, not just a
     * unit's presence. See FAQ v2.20 §31.4/§31.7 (daemons need a same-god character).
     */
    requiresOption?: string
    /**
     * When true, a unit of `requiresAnyOf` must be the General, not just present
     * (Reino del Caos p.107: the Beastman Battle Standard Bearer only "si el
     * General es un Caudillo o Shaman Hombre Bestia"). Not with `requiresOption`.
     */
    requiresGeneral?: boolean
    /**
     * Human-readable requirement for the warning message (e.g. "a Khorne
     * character"). Falls back to the joined names in `requiresAnyOf`.
     */
    requiresLabelEn?: string
    requiresLabelEs?: string
  }[]
}

export interface Army {
  id: string
  name: string
  /** Spanish name. Falls back to `name`. */
  nameEs?: string
  composition: CompositionRules
  units: UnitProfile[]
  magicItems: MagicItem[]
  selectionRules?: SelectionRules
}

/** A single chosen unit/character in a roster. */
export interface RosterEntry {
  /** Unique instance id within the roster. */
  id: string
  unitId: string
  size: number
  optionIds: string[]
  magicItemIds: string[]
  /**
   * The magic items of the unit's fixed companion (OLD-72, Niblit), a slot of
   * his own beside `magicItemIds`. Absent on rosters saved before it existed and
   * when the companion carries nothing; read it through `companionCarriedItems`.
   */
  companionMagicItemIds?: string[]
  /** The chosen mount id (from the unit's `mounts`), if any. */
  mountId?: string
  /**
   * The unit's chosen **magic standard** — a `banner` magic item id. At most one
   * per unit, carried by the regiment's standard bearer. Distinct from a
   * character's `magicItemIds` (which stays character-only). See UnitProfile.magicStandard.
   */
  magicStandardId?: string
  /** The chosen lore of magic (id into MAGIC_LORES), if the unit is a wizard. */
  loreId?: string
  isGeneral?: boolean
  isBSB?: boolean
  /**
   * How many of each `counted` option the entry buys, keyed by option id
   * (OLD-63). Absent on rosters saved before counted options existed; a key is
   * removed when its count drops to 0. Read it through `countedOptionCount`.
   */
  optionCounts?: Record<string, number>
  /**
   * The fixed magic items and extras, by id, the player left out of a character
   * with `fixedItemsOptional`. Absent when he carries them all. Read it through
   * `isLeftOut`.
   */
  leftOutIds?: string[]
  /**
   * The entry of the regiment this champion leads. Absent until the player picks
   * one; the entry it names may be gone, so read it through `ledRegiment`.
   */
  leadsEntryId?: string
}

export interface Roster {
  id: string
  name: string
  armyId: string
  pointsLimit: number
  entries: RosterEntry[]
}

export type Severity = 'error' | 'warning'

export interface RuleViolation {
  severity: Severity
  /** Machine-readable rule id, e.g. 'points-over'. */
  rule: string
  message: string
  /** The offending entry, when applicable. */
  entryId?: string
}

/**
 * Standard 5th edition composition: 50% characters max, 25% regiments min, and
 * SEPARATE 0-25% caps for war machines (incl. chariots) and monsters — as set
 * out in the 4th/5th ed army-list organisation charts (e.g. Dark Elves p.48).
 */
export const STANDARD_5E_COMPOSITION: CompositionRules = {
  maxCharactersPct: 50,
  minRegimentsPct: 25,
  maxWarMachinesPct: 25,
  maxMonstersPct: 25,
  requiresGeneral: true,
}
