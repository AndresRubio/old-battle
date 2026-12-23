import type { Army, EquipmentOption, MountOption, ProfileBlock, SelectionRules, StatLine, UnitProfile } from '../types'
import { STANDARD_5E_COMPOSITION } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// Orcs & Goblins — data transcribed from the official Orcs & Goblins army list
// (1997, by Rick Priestley), the 4th/5th-edition army book.
// Points, profiles, equipment costs and 0-1 limits are taken directly from the
// book's army list (pp. 76-93) and bestiary (pp. 57-75).
//
// NOTE: the book gives Movement in centimetres; values here are converted to the
// inches used elsewhere in the app (10cm→4", 12→5", 15→6", 18→7", 20→8", 22→9").
// Stat columns in the book are M / HA(WS) / HP(BS) / F(S) / R(T) / H(W) / I / A / L(Ld).
// All profiles here use the army-list stat lines (not the bestiary summaries).

// --- Army-specific equipment options (per-model costs from the per-unit OPCIONES
//     lines, pp.82-88; same `id` = mutually exclusive slot reused at the unit's price). ---
const SHIELD_HALF: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 0.5 }
const SHIELD_1: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 1 }
const LIGHT_ARMOUR_1: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 1 }
const LIGHT_ARMOUR_2: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 }
const SPEARS_1: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 1 }
const SPEARS_2: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 2 }
const SPEARS_HALF: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 0.5 }
const TWO_HAND_2: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapon', pointsPerModel: 2 }
const TWO_HAND_1: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapon', pointsPerModel: 1 }
const HALBERD_2: EquipmentOption = { id: 'halberd', name: 'Halberds', pointsPerModel: 2 }
const HALBERD_1: EquipmentOption = { id: 'halberd', name: 'Halberds', pointsPerModel: 1 }
const ADD_HAND_WEAPON_1: EquipmentOption = { id: 'add-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 }
const BOW_2: EquipmentOption = { id: 'bow', name: 'Bow', pointsPerModel: 2 }
const BOW_4: EquipmentOption = { id: 'bow', name: 'Bow', pointsPerModel: 4 }
const SHORTBOW_1: EquipmentOption = { id: 'short-bow', name: 'Short bow', pointsPerModel: 1 }
const SHORTBOW_HALF: EquipmentOption = { id: 'short-bow', name: 'Short bow', pointsPerModel: 0.5 }
const CROSSBOW_1: EquipmentOption = { id: 'crossbow', name: 'Crossbow (instead of Bow)', pointsPerModel: 1 }

// OLD-25: light armour for an Orc war machine's crew. Book p.87, identical line
// under LANZADOR DE ROCAS and LANZAVIROTES: "La dotación [...] puede equiparse
// con Armaduras Ligeras por un coste adicional de +2 puntos por miniatura", and
// each of those machines "cuenta con tres Orcos" as its fixed crew — so the whole
// upgrade is 3 x 2 = 6 points. It MUST be `flat`: a war machine is a single-model
// entry to `entryPoints` (only role 'regiment' multiplies by `size`), so a
// per-model 2 would charge 2 points for the whole crew. Same shape as Norsca's
// dwarf-crew option. The book gives these machines no other option, and no extra
// crew at all — the only "tripulantes adicionales" it prices are the chariots'
// (p.88, done in OLD-23).
const WAR_MACHINE_CREW_LIGHT_ARMOUR: EquipmentOption = {
  id: 'light-armour',
  name: 'Crew light armour',
  pointsPerModel: 6,
  flat: true,
  description: 'Light armour for the machine\'s three Orc crew (book p.87: +2 pts per crew model).',
  descEs: 'Armaduras ligeras para los tres Orcos de la dotación (libro p.87: +2 ptos por miniatura de la dotación).',
}

// OLD-28: the three kinds of Troll. The army list (p.86) sells them as ONE
// entry — "cualquier número de Trolls, de cualquiera de los tres tipos: Trolls,
// Trolls de Río, y Trolls de Piedra" — all at the same 65 pts/model, so the type
// is a free choice rather than an upgrade, hence `pointsPerModel: 0`. "Los
// Trolls deben estar organizados en unidades del mismo tipo", so the three share
// one `exclusiveGroup` and picking two is flagged as `options-exclusive-group`.
// The army-list entry sends you to the Bestiary for the rules; the per-type
// wording below is from there (p.75).
const TROLL_TYPE_COMMON: EquipmentOption = {
  id: 'troll-type-common', name: 'Common Troll', pointsPerModel: 0, exclusiveGroup: 'troll-type',
  description:
    'Bestiary p.75. No extra rule beyond the fear, stupidity, regeneration and vomit attack every Troll has.',
  descEs:
    'Bestiario p.75. Sin regla adicional más allá del miedo, la estupidez, la regeneración y el vómito que tienen todos los Trolls.',
}
const TROLL_TYPE_RIVER: EquipmentOption = {
  id: 'troll-type-river', name: 'River Troll', pointsPerModel: 0, exclusiveGroup: 'troll-type',
  description:
    'Bestiary p.75: its stench forces any enemy to apply -1 to hit it in close combat, down to a minimum chance of 6. Shooting is unaffected.',
  descEs:
    'Bestiario p.75: su hedor obliga a cualquier enemigo a aplicar un -1 a las tiradas para impactarlo en combate cuerpo a cuerpo, hasta una posibilidad mínima de 6. No afecta al disparo.',
}
const TROLL_TYPE_STONE: EquipmentOption = {
  id: 'troll-type-stone', name: 'Stone Troll', pointsPerModel: 0, exclusiveGroup: 'troll-type',
  description:
    'Bestiary p.75: natural magic resistance — a spell cast at the unit is automatically dispelled on a 4, 5 or 6 on 1D6. It applies to both sides\' spells, and does not stop magic weapons or items unless they cast spells the conventional way.',
  descEs:
    'Bestiario p.75: resistencia mágica natural — todo hechizo lanzado contra la unidad se dispersa automáticamente con un resultado de 4, 5 ó 6 en 1D6. Se aplica a los hechizos de ambos bandos y no afecta a las armas ni objetos mágicos, salvo a los que lancen hechizos de la forma convencional.',
}

// --- Character equipment (book printed p.78 "LISTA DE EQUIPO", PDF page 80):
//     "La siguiente tabla indica todas las armas y armaduras normales con que
//     puede equiparse un personaje Orco o Goblin." The first Sword/Axe/Mace or
//     any other hand weapon is free and is already every character's base kit,
//     so only the nine paid rows appear here:
//       arma de mano adicional 1 · arma a dos manos 2 · lanza 1 · alabarda 2 ·
//       arco 2 · arco corto 1 · ballesta 3 · escudo 1 · armadura ligera 2
//     Names are SINGULAR — a character is one model. The plural per-model
//     constants above are the regiment prices from the pp.82-88 OPCIONES lines,
//     a different table that happens to share several ids.
//     The book offers Orcs & Goblins NO heavy armour: the armour-save table on
//     the same page mentions it, but the Equipment List does not list it, so its
//     absence here is the book's, not an omission. ---
const OG_CHARACTER_EQUIPMENT: EquipmentOption[] = [
  { id: 'add-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 },
  { id: 'two-hand', name: 'Two-handed weapon', pointsPerModel: 2 },
  { id: 'spear', name: 'Spear', pointsPerModel: 1 },
  { id: 'halberd', name: 'Halberd', pointsPerModel: 2 },
  { id: 'bow', name: 'Bow', pointsPerModel: 2 },
  { id: 'short-bow', name: 'Short bow', pointsPerModel: 1 },
  { id: 'crossbow', name: 'Crossbow', pointsPerModel: 3 },
  { id: 'shield', name: 'Shield', pointsPerModel: 1 },
  { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 },
]

// Shamans may not take shield or light armour (Linear OLD-29) — derived from
// OG_CHARACTER_EQUIPMENT rather than hand-duplicated so the other seven rows
// (and their prices) can never drift from the Warboss/BSB/Big Boss/Boss list.
const OG_SHAMAN_EQUIPMENT: EquipmentOption[] = OG_CHARACTER_EQUIPMENT.filter(
  (option) => option.id !== 'shield' && option.id !== 'light-armour',
)

// Shaman level upgrades — cumulative costs from the book (p.81).
// Each level has its own FULL profile per the p.81 "Shamanes Orcos" table
// (M10cm→4"): Shaman S3 W1 I3 A1 / Paladín S4 W2 I3 A1 / Maestro S4 W3 I4 A2 /
// Gran S4 W4 I5 A3 L8. Level 1 is the unit's base statLine; levels 2-4 carry a
// replacement `statLine` resolved by `effectiveStatLine`. Per the p.81 note
// "Los Orcos Salvajes usan los atributos de los Shamanes Orcos", the Savage Orc
// Shaman shares the same rows.
const ORC_SHAMAN_L2_STATS: StatLine = { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 2, I: 3, A: 1, Ld: 7 }
const ORC_SHAMAN_L3_STATS: StatLine = { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 3, I: 4, A: 2, Ld: 7 }
const ORC_SHAMAN_L4_STATS: StatLine = { M: 4, WS: 3, BS: 3, S: 4, T: 5, W: 4, I: 5, A: 3, Ld: 8 }
// Orc Shaman:        57 → 118 → 211 → 287  (deltas: +61 / +154 / +230)
const ORC_SHAMAN_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Paladín Shaman)', pointsPerModel: 61, magicItemSlotsDelta: 1, statLine: ORC_SHAMAN_L2_STATS },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Maestro Shaman)', pointsPerModel: 154, magicItemSlotsDelta: 2, statLine: ORC_SHAMAN_L3_STATS },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Gran Shaman)', pointsPerModel: 230, magicItemSlotsDelta: 3, statLine: ORC_SHAMAN_L4_STATS },
]
// Savage Orc Shaman: 59 → 122 → 219 → 303  (deltas: +63 / +160 / +244)
const SAVAGE_ORC_SHAMAN_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Paladín Shaman)', pointsPerModel: 63, magicItemSlotsDelta: 1, statLine: ORC_SHAMAN_L2_STATS },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Maestro Shaman)', pointsPerModel: 160, magicItemSlotsDelta: 2, statLine: ORC_SHAMAN_L3_STATS },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Gran Shaman)', pointsPerModel: 244, magicItemSlotsDelta: 3, statLine: ORC_SHAMAN_L4_STATS },
]
// Goblin Shaman (all goblin types) full profile per the p.81 "Shamanes
// Goblins" table (M10cm→4"): Shaman S3 T4 W1 I3 A1 L5 / Paladín S4 T4 W2 I3
// A1 L5 / Maestro S4 T4 W3 I4 A2 L5 / Gran S4 T4 W4 I5 A3 L6. Level 1 is the
// unit's base statLine; levels 2-4 carry a replacement `statLine` resolved by
// `effectiveStatLine`. The table applies to Goblin, Forest Goblin and Night
// Goblin Shamans alike, so they share these rows.
const GOBLIN_SHAMAN_L2_STATS: StatLine = { M: 4, WS: 2, BS: 3, S: 4, T: 4, W: 2, I: 3, A: 1, Ld: 5 }
const GOBLIN_SHAMAN_L3_STATS: StatLine = { M: 4, WS: 2, BS: 3, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 5 }
const GOBLIN_SHAMAN_L4_STATS: StatLine = { M: 4, WS: 2, BS: 3, S: 4, T: 4, W: 4, I: 5, A: 3, Ld: 6 }
// Goblin Shaman (all goblin types): 28 → 83 → 159 → 253  (deltas: +55 / +131 / +225)
const GOBLIN_SHAMAN_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Paladín Shaman)', pointsPerModel: 55, magicItemSlotsDelta: 1, statLine: GOBLIN_SHAMAN_L2_STATS },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Maestro Shaman)', pointsPerModel: 131, magicItemSlotsDelta: 2, statLine: GOBLIN_SHAMAN_L3_STATS },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Gran Shaman)', pointsPerModel: 225, magicItemSlotsDelta: 3, statLine: GOBLIN_SHAMAN_L4_STATS },
]

// --- Beast statlines (draught beasts & ridden bestiary). Movement already in
//     inches (War Boar 18cm→7", Giant Wolf 22cm→9", Giant Spider 18cm→7").
//     Book rows, all nine columns M HA HP F R H I A L (p.79 mount table, matching
//     the p.74/p.73 bestiary, both p.82 rider entries, the p.88 chariots and the
//     p.98 reference table):
//       War Boar    18 4 0 3 4 1 3 1 3
//       Giant Wolf  22 4 0 3 3 1 3 1 3
//     One constant each, shared by character mounts, cavalry steeds and chariot
//     draught teams — keep them that way so a book row lives in exactly one place. ---
const WAR_BOAR_STATS: StatLine = { M: 7, WS: 4, BS: 0, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 3 }
const GIANT_WOLF_STATS: StatLine = { M: 9, WS: 4, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 3 }
// Giant Spider ridden profile (book p.73 mount row: M18 HA3 HP0 F4 R3 H1 I1 A1 L5).
const GIANT_SPIDER_STATS: StatLine = { M: 7, WS: 3, BS: 0, S: 4, T: 3, W: 1, I: 1, A: 1, Ld: 5 }

// --- Character mounts. Costs from the per-character OPCIONES lines (War Boar +8,
//     Giant Wolf +4, Giant Spider +4); monster mounts reuse the bestiary
//     statlines/special rules of the matching monster entries below. ---
const WAR_BOAR_MOUNT: MountOption = {
  id: 'mount-war-boar', name: 'War Boar', nameEs: 'Jabalí de Guerra',
  points: 8, statLine: WAR_BOAR_STATS,
  specialRules: ['Boar charge (S+2)', 'Tough hide (+1 armour save)', 'Obstinate boar (-1 Ld to rider)'],
}
const GIANT_WOLF_MOUNT: MountOption = {
  id: 'mount-giant-wolf', name: 'Giant Wolf', nameEs: 'Lobo Gigante',
  points: 4, statLine: GIANT_WOLF_STATS,
}
const GIANT_SPIDER_MOUNT: MountOption = {
  id: 'mount-giant-spider', name: 'Giant Spider', nameEs: 'Araña Gigante',
  points: 4, statLine: GIANT_SPIDER_STATS,
  specialRules: ['Move through woods/terrain freely'],
}
const WINGED_SERPENT_MOUNT: MountOption = {
  id: 'mount-winged-serpent', name: 'Winged Serpent', nameEs: 'Serpiente Alada',
  points: 180, statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
  specialRules: ['Flying', 'Large target', 'Causes terror', 'Tail sting (poison)', 'Scaly skin (5+ save)'],
}
const GRIFFON_MOUNT: MountOption = {
  id: 'mount-griffon', name: 'Griffon', nameEs: 'Grifo',
  points: 150, statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
  specialRules: ['Flying', 'Large target', 'Terror'],
}
const HIPPOGRIFF_MOUNT: MountOption = {
  id: 'mount-hippogriff', name: 'Hippogriff', nameEs: 'Hipogrifo',
  points: 145, statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
  specialRules: ['Flying', 'Large target'],
}
const MANTICORE_MOUNT: MountOption = {
  id: 'mount-manticore', name: 'Manticore', nameEs: 'Mantícora',
  points: 200, statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
  specialRules: ['Flying', 'Large target', 'Terror'],
}
const CHIMERA_MOUNT: MountOption = {
  id: 'mount-chimera', name: 'Chimera', nameEs: 'Quimera',
  points: 250, statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
  specialRules: ['Flying', 'Large target', 'Terror'],
}
const DRAGON_MOUNT: MountOption = {
  id: 'mount-dragon', name: 'Dragon', nameEs: 'Dragón',
  points: 450, statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
  specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
}

// --- Chariot mounts (book p.88): characters may ride a chariot instead of a
//     beast/monster. The chariot brings its own crew, draught beasts and
//     chassis (display profiles) plus its own selectable options — extra crew,
//     crew shields/short bows (priced per crewman) and scythed wheels. ---
const CHARIOT_CHASSIS_STATS = { S: 7, T: 7, W: 3, I: 1 } as const
const ORC_BOAR_CHARIOT_MOUNT: MountOption = {
  id: 'mount-boar-chariot', name: 'Orc Boar Chariot', nameEs: 'Carruaje de Jabalíes Orco',
  points: 81,
  baseCrew: 2,
  profiles: [
    {
      name: '2 Orc crew', nameEs: '2 tripulantes Orcos',
      // PDF p.88: Orc crew M10 HA3 HP3 F3 R4 H1 I2 A1 L7
      statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
      specialRules: ['Swords & light armour'],
    },
    {
      name: '2 War Boars', nameEs: '2 Jabalíes de Guerra',
      statLine: WAR_BOAR_STATS,
      specialRules: ['Boar charge (S+2)', 'Tough hide (+1 armour save)'],
    },
    { name: 'Chariot', nameEs: 'Carro', statLine: CHARIOT_CHASSIS_STATS },
  ],
  options: [
    { id: 'mount-boar-chariot-crew3', name: '3rd crewman', pointsPerModel: 7.5, flat: true, addsCrewman: true },
    { id: 'mount-boar-chariot-crew4', name: '4th crewman', pointsPerModel: 7.5, flat: true, addsCrewman: true },
    { id: 'mount-boar-chariot-shields', name: 'Shields for crew', pointsPerModel: 1, perCrewman: true },
    { id: 'mount-boar-chariot-bows', name: 'Short bows for crew', pointsPerModel: 1, perCrewman: true },
    { id: 'mount-boar-chariot-scythes', name: 'Scythed wheels', pointsPerModel: 20, flat: true },
  ],
}
const GOBLIN_WOLF_CHARIOT_MOUNT: MountOption = {
  id: 'mount-wolf-chariot', name: 'Goblin Wolf Chariot', nameEs: 'Carruaje de Lobos Goblin',
  points: 65,
  baseCrew: 2,
  profiles: [
    {
      name: '2 Goblin crew', nameEs: '2 tripulantes Goblins',
      // PDF p.88: Goblin crew M10 HA2 HP3 F3 R3 H1 I2 A1 L5
      statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
      specialRules: ['Swords & light armour'],
    },
    { name: '2 Giant Wolves', nameEs: '2 Lobos Gigantes', statLine: GIANT_WOLF_STATS },
    { name: 'Chariot', nameEs: 'Carro', statLine: CHARIOT_CHASSIS_STATS },
  ],
  options: [
    { id: 'mount-wolf-chariot-crew3', name: '3rd crewman', pointsPerModel: 3.5, flat: true, addsCrewman: true },
    { id: 'mount-wolf-chariot-crew4', name: '4th crewman', pointsPerModel: 3.5, flat: true, addsCrewman: true },
    { id: 'mount-wolf-chariot-wolf3', name: '3rd Giant Wolf', pointsPerModel: 4, flat: true },
    { id: 'mount-wolf-chariot-shields', name: 'Shields for crew', pointsPerModel: 0.5, perCrewman: true },
    { id: 'mount-wolf-chariot-bows', name: 'Short bows for crew', pointsPerModel: 0.5, perCrewman: true },
    { id: 'mount-wolf-chariot-scythes', name: 'Scythed wheels', pointsPerModel: 20, flat: true },
  ],
}

// --- Standalone chariot unit options (og-orc-boar-chariot / og-goblin-wolf-chariot,
//     p.88 OPCIONES lines). These two chariots also exist as a MountOption a
//     character can ride (ORC_BOAR_CHARIOT_MOUNT / GOBLIN_WOLF_CHARIOT_MOUNT
//     above) — same upgrades, same points.
//
//     OLD-35: `perCrewman`/`addsCrewman` are no longer mount-specific. The unit
//     resolver now honours them too (`unitOptionCost`/`unitCrewCount` in
//     rules/points.ts, off `UnitProfile.baseCrew`), so these standalone entries
//     use the same mechanism as the mount versions and the two price
//     identically for the same crew and kit. OLD-23 had recorded the old
//     limitation here on purpose: shields and short bows were listed as plain
//     per-model options, which on a chariot (always 1 "model") charged for a
//     single crewman. The book charges "+1 punto por tripulante" / "+0,5 puntos
//     por tripulante" (p.88) and the crew is NOT fixed — up to two extra
//     crewmen may be bought — so a `flat` pre-multiplied total (the OLD-25 /
//     OLD-31 fix) cannot express it. Scythed wheels stay flat: the book prices
//     them "por carruaje". The extra Giant Wolf's +4 carries no per-anything
//     qualifier, so it stays flat too. ---
const ORC_CHARIOT_CREW3: EquipmentOption = { id: 'og-orc-chariot-crew3', name: '3rd crewman', pointsPerModel: 7.5, flat: true, addsCrewman: true }
const ORC_CHARIOT_CREW4: EquipmentOption = { id: 'og-orc-chariot-crew4', name: '4th crewman', pointsPerModel: 7.5, flat: true, addsCrewman: true }
const ORC_CHARIOT_SHIELDS: EquipmentOption = { id: 'og-orc-chariot-shields', name: 'Shields for crew', pointsPerModel: 1, perCrewman: true }
const ORC_CHARIOT_BOWS: EquipmentOption = { id: 'og-orc-chariot-bows', name: 'Short bows for crew', pointsPerModel: 1, perCrewman: true }
const ORC_CHARIOT_SCYTHES: EquipmentOption = { id: 'og-orc-chariot-scythes', name: 'Scythed wheels', pointsPerModel: 20, flat: true }
const GOBLIN_CHARIOT_CREW3: EquipmentOption = { id: 'og-goblin-chariot-crew3', name: '3rd crewman', pointsPerModel: 3.5, flat: true, addsCrewman: true }
const GOBLIN_CHARIOT_CREW4: EquipmentOption = { id: 'og-goblin-chariot-crew4', name: '4th crewman', pointsPerModel: 3.5, flat: true, addsCrewman: true }
const GOBLIN_CHARIOT_WOLF3: EquipmentOption = { id: 'og-goblin-chariot-wolf3', name: '3rd Giant Wolf', pointsPerModel: 4, flat: true }
const GOBLIN_CHARIOT_SHIELDS: EquipmentOption = { id: 'og-goblin-chariot-shields', name: 'Shields for crew', pointsPerModel: 0.5, perCrewman: true }
const GOBLIN_CHARIOT_BOWS: EquipmentOption = { id: 'og-goblin-chariot-bows', name: 'Short bows for crew', pointsPerModel: 0.5, perCrewman: true }
const GOBLIN_CHARIOT_SCYTHES: EquipmentOption = { id: 'og-goblin-chariot-scythes', name: 'Scythed wheels', pointsPerModel: 20, flat: true }

/** Monster mounts open to any Orc/Goblin warboss ("or a monster"). */
const MONSTER_MOUNTS: MountOption[] = [
  WINGED_SERPENT_MOUNT, GRIFFON_MOUNT, HIPPOGRIFF_MOUNT, MANTICORE_MOUNT, CHIMERA_MOUNT, DRAGON_MOUNT,
]
// Character mount lists (p.88): orc characters ride the Boar Chariot, goblin
// characters (all kinds) the Wolf Chariot.
const ORC_MOUNTS: MountOption[] = [WAR_BOAR_MOUNT, ORC_BOAR_CHARIOT_MOUNT, ...MONSTER_MOUNTS]
// Oglok, Gorfang and Morglum (pp.90-92) may also enter battle in a chariot drawn by War
// Boars or by Giant Wolves; the generic Orc characters keep ORC_MOUNTS (OLD-63).
const ORC_SPECIAL_MOUNTS: MountOption[] = [...ORC_MOUNTS, GOBLIN_WOLF_CHARIOT_MOUNT]
const GOBLIN_MOUNTS: MountOption[] = [GIANT_WOLF_MOUNT, GOBLIN_WOLF_CHARIOT_MOUNT, ...MONSTER_MOUNTS]
const FOREST_GOBLIN_MOUNTS: MountOption[] = [GIANT_SPIDER_MOUNT, GOBLIN_WOLF_CHARIOT_MOUNT, ...MONSTER_MOUNTS]
// Night Goblins never ride a beast — "a monster or chariot only".
const NIGHT_GOBLIN_MOUNTS: MountOption[] = [GOBLIN_WOLF_CHARIOT_MOUNT, ...MONSTER_MOUNTS]

// --- Fixed (non-selectable) mounts: cost already baked into the model's points,
//     so these are display-only profiles. ---
const WAR_BOAR_PROFILE: ProfileBlock = {
  name: 'War Boar', nameEs: 'Jabalí de Guerra', statLine: WAR_BOAR_STATS,
  specialRules: ['Boar charge (S+2)', 'Tough hide (+1 armour save)', 'Obstinate boar (-1 Ld to rider)'],
}
const WINGED_SERPENT_PROFILE: ProfileBlock = {
  name: 'Winged Serpent', nameEs: 'Serpiente Alada',
  statLine: WINGED_SERPENT_MOUNT.statLine!, specialRules: WINGED_SERPENT_MOUNT.specialRules,
}

const units: UnitProfile[] = [
  // ===== PERSONAJES — Characters (0-50%) =====

  // ----- Señores de la Guerra (Warbosses) — lord -----
  {
    id: 'og-warboss-black-orc',
    name: 'Black Orc Warboss',
    nameEs: 'Señor de la Guerra Orco Negro',
    role: 'character',
    pointsPerModel: 140,
    // PDF p.79: M10 HA7 HP6 F5 R5 H3 I5 A4 L10
    statLine: { M: 4, WS: 7, BS: 6, S: 5, T: 5, W: 3, I: 5, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Immune to Animosity', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-warboss-orc',
    name: 'Orc Warboss',
    nameEs: 'Señor de la Guerra Orco',
    role: 'character',
    pointsPerModel: 110,
    // PDF p.79: M10 HA6 HP6 F4 R5 H3 I5 A4 L9
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 9 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-warboss-savage-orc',
    name: 'Savage Orc Warboss',
    nameEs: 'Señor de la Guerra Orco Salvaje',
    role: 'character',
    pointsPerModel: 150,
    // PDF p.79: M10 HA6 HP6 F4 R5 H3 I5 A4 L9
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 9 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Frenzy (Savage Orcs)', '6+ ward save (war paint)', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-warboss-goblin',
    name: 'Goblin Warboss',
    nameEs: 'Señor de la Guerra Goblin',
    role: 'character',
    pointsPerModel: 50,
    // PDF p.79: M10 HA5 HP6 F4 R4 H3 I5 A4 L7
    statLine: { M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 7 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Fear Elves', 'May ride Giant Wolf (+4 pts) or a monster/chariot'],
  },
  {
    id: 'og-warboss-forest-goblin',
    name: 'Forest Goblin Warboss',
    nameEs: 'Señor de la Guerra Goblin Silvano',
    role: 'character',
    pointsPerModel: 50,
    // PDF p.79: M10 HA5 HP6 F4 R4 H3 I5 A4 L7
    statLine: { M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 7 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: FOREST_GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Fear Elves', 'May ride Giant Spider (+4 pts) or a monster/chariot'],
  },
  {
    id: 'og-warboss-night-goblin',
    name: 'Night Goblin Warboss',
    nameEs: 'Señor de la Guerra Goblin Nocturno',
    role: 'character',
    pointsPerModel: 50,
    // PDF p.79: M10 HA5 HP6 F4 R4 H3 I5 A4 L7
    statLine: { M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 7 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: NIGHT_GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Fear Elves', 'Hatred of Dwarfs', 'May ride a monster or chariot only'],
  },

  // ----- 0-1 Portaestandarte de Batalla (BSB) — champion -----
  {
    id: 'og-bsb-black-orc',
    name: 'Black Orc Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Orco Negro',
    role: 'character',
    pointsPerModel: 92,
    // PDF p.79: M10 HA5 HP4 F5 R4 I3 A2 L8
    statLine: { M: 4, WS: 5, BS: 4, S: 5, T: 4, W: 1, I: 3, A: 2, Ld: 8 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.79 "Monturas: mismas que el Señor de la Guerra" — same mounts as the Warlord.
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Army Battle Standard', 'Immune to Animosity', 'One magic item (may be a magic standard)'],
  },
  {
    id: 'og-bsb-orc',
    name: 'Orc Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Orco',
    role: 'character',
    pointsPerModel: 83,
    // PDF p.79: M10 HA4 HP4 F4 R4 I3 A2 L7
    statLine: { M: 4, WS: 4, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.79 "Monturas: mismas que el Señor de la Guerra" — same mounts as the Warlord.
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Army Battle Standard', 'Animosity', 'One magic item (may be a magic standard)'],
  },
  {
    id: 'og-bsb-savage-orc',
    name: 'Savage Orc Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Orco Salvaje',
    role: 'character',
    pointsPerModel: 95,
    // PDF p.79: M10 HA4 HP4 F4 R4 I3 A2 L7
    statLine: { M: 4, WS: 4, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.79 "Monturas: mismas que el Señor de la Guerra" — same mounts as the Warlord.
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Army Battle Standard', 'Animosity', 'Frenzy (Savage Orcs)', 'One magic item (may be a magic standard)'],
  },
  {
    id: 'og-bsb-goblin',
    name: 'Goblin Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Goblin',
    role: 'character',
    pointsPerModel: 65,
    // PDF p.79: M10 HA3 HP4 F4 R3 I3 A2 L5
    statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.79 "Monturas: mismas que el Señor de la Guerra" — same mounts as the Warlord.
    mounts: GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Army Battle Standard', 'Animosity', 'Fear Elves', 'One magic item (may be a magic standard)'],
  },
  {
    id: 'og-bsb-forest-goblin',
    name: 'Forest Goblin Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Goblin Silvano',
    role: 'character',
    pointsPerModel: 65,
    // PDF p.79: M10 HA3 HP4 F4 R3 I3 A2 L5
    statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.79 "Monturas: mismas que el Señor de la Guerra" — same mounts as the Warlord.
    mounts: FOREST_GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Army Battle Standard', 'Animosity', 'Fear Elves', 'One magic item (may be a magic standard)'],
  },
  {
    id: 'og-bsb-night-goblin',
    name: 'Night Goblin Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Goblin Nocturno',
    role: 'character',
    pointsPerModel: 65,
    // PDF p.79: M10 HA3 HP4 F4 R3 I3 A2 L5
    statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.79 "Monturas: mismas que el Señor de la Guerra" — same mounts as the Warlord.
    mounts: NIGHT_GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Army Battle Standard', 'Animosity', 'Fear Elves', 'Hatred of Dwarfs', 'One magic item (may be a magic standard)'],
  },

  // ----- Grandes Jefes (Big Bosses) — hero -----
  {
    id: 'og-bigboss-black-orc',
    name: 'Black Orc Big Boss',
    nameEs: 'Gran Jefe Orco Negro',
    role: 'character',
    pointsPerModel: 91,
    // PDF p.80: M10 HA6 HP5 F5 R5 I4 A3 L9
    statLine: { M: 4, WS: 6, BS: 5, S: 5, T: 5, W: 2, I: 4, A: 3, Ld: 9 },
    isCharacter: true,
    characterRank: 'hero',
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Immune to Animosity', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-bigboss-orc',
    name: 'Orc Big Boss',
    nameEs: 'Gran Jefe Orco',
    role: 'character',
    pointsPerModel: 72,
    // PDF p.80: M10 HA5 HP5 F4 R5 I4 A3 L8
    statLine: { M: 4, WS: 5, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'hero',
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-bigboss-savage-orc',
    name: 'Savage Orc Big Boss',
    nameEs: 'Gran Jefe Orco Salvaje',
    role: 'character',
    pointsPerModel: 98,
    // PDF p.80: M10 HA5 HP5 F4 R5 I4 A3 L8
    statLine: { M: 4, WS: 5, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'hero',
    mounts: ORC_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Frenzy (Savage Orcs)', '6+ ward save (war paint)', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-bigboss-goblin',
    name: 'Goblin Big Boss',
    nameEs: 'Gran Jefe Goblin',
    role: 'character',
    pointsPerModel: 33,
    // PDF p.80: M10 HA4 HP5 F4 R4 I4 A3 L6
    statLine: { M: 4, WS: 4, BS: 5, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    isCharacter: true,
    characterRank: 'hero',
    mounts: GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Fear Elves', 'May ride Giant Wolf (+4 pts) or a monster/chariot'],
  },
  {
    id: 'og-bigboss-forest-goblin',
    name: 'Forest Goblin Big Boss',
    nameEs: 'Gran Jefe Goblin Silvano',
    role: 'character',
    pointsPerModel: 33,
    // PDF p.80: M10 HA4 HP5 F4 R4 I4 A3 L6
    statLine: { M: 4, WS: 4, BS: 5, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    isCharacter: true,
    characterRank: 'hero',
    mounts: FOREST_GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Fear Elves', 'May ride Giant Spider (+4 pts) or a monster/chariot'],
  },
  {
    id: 'og-bigboss-night-goblin',
    name: 'Night Goblin Big Boss',
    nameEs: 'Gran Jefe Goblin Nocturno',
    role: 'character',
    pointsPerModel: 33,
    // PDF p.80: M10 HA4 HP5 F4 R4 I4 A3 L6
    statLine: { M: 4, WS: 4, BS: 5, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    isCharacter: true,
    characterRank: 'hero',
    mounts: NIGHT_GOBLIN_MOUNTS,
    options: OG_CHARACTER_EQUIPMENT,
    specialRules: ['Animosity', 'Fear Elves', 'Hatred of Dwarfs', 'May ride a monster or chariot only'],
  },

  // ----- Jefes (Bosses / regiment champions) — champion -----
  {
    id: 'og-boss-black-orc',
    name: 'Black Orc Boss',
    nameEs: 'Jefe Orco Negro',
    role: 'character',
    pointsPerModel: 42,
    // Book p.80 "Jefes": M10 HA5 HP4 F5 R4 H1 I3 A2 L8 (was mistranscribed as I1/A3)
    statLine: { M: 4, WS: 5, BS: 4, S: 5, T: 4, W: 1, I: 3, A: 2, Ld: 8 },
    isCharacter: true,
    characterRank: 'champion',
    // p.80: "Un Jefe es siempre de la misma raza que la de la Peña a la que pertenece".
    leads: ['og-black-orcs'],
    takesRegimentKit: true,
    specialRules: ['Equipped as his regiment (Equipment List prices)', 'Leads a Black Orc regiment', 'Immune to Animosity'],
  },
  {
    id: 'og-boss-orc',
    name: 'Orc Boss',
    nameEs: 'Jefe Orco',
    role: 'character',
    pointsPerModel: 33,
    // Book p.80 "Jefes": M10 HA4 HP4 F4 R4 H1 I3 A2 L7 (was mistranscribed as HP3/F3/I1)
    statLine: { M: 4, WS: 4, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['og-orc-boyz', 'og-arrer-boyz', 'og-big-uns', 'og-orc-boar-boyz'],
    takesRegimentKit: true,
    mounts: [
      { ...WAR_BOAR_MOUNT, withRegiments: { ids: ['og-orc-boar-boyz'] } },
    ],
    specialRules: ['Equipped as his regiment (Equipment List prices)', 'Leads an Orc regiment', 'Animosity'],
  },
  {
    id: 'og-boss-savage-orc',
    name: 'Savage Orc Boss',
    nameEs: 'Jefe Orco Salvaje',
    role: 'character',
    pointsPerModel: 45,
    // Book p.80 "Jefes": M10 HA4 HP4 F4 R4 H1 I3 A2 L7 (was mistranscribed as HP3/F3/I1)
    statLine: { M: 4, WS: 4, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['og-savage-orcs', 'og-savage-boar-boyz'],
    takesRegimentKit: true,
    mounts: [
      { ...WAR_BOAR_MOUNT, withRegiments: { ids: ['og-savage-boar-boyz'] } },
    ],
    specialRules: ['Equipped as his regiment (Equipment List prices)', 'Leads a Savage Orc regiment', 'Animosity', 'Frenzy (Savage Orcs)'],
  },
  {
    id: 'og-boss-goblin',
    name: 'Goblin Boss',
    nameEs: 'Jefe Goblin',
    role: 'character',
    pointsPerModel: 15,
    // Book p.80 "Jefes": M10 HA3 HP4 F4 R3 H1 I3 A2 L5 (was mistranscribed as HP2/F3/I1)
    statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['og-goblins', 'og-goblin-wolf-riders'],
    takesRegimentKit: true,
    mounts: [
      { ...GIANT_WOLF_MOUNT, withRegiments: { ids: ['og-goblin-wolf-riders'] } },
    ],
    specialRules: ['Equipped as his regiment (Equipment List prices)', 'Leads a Goblin regiment', 'Animosity', 'Fear Elves'],
  },
  {
    id: 'og-boss-forest-goblin',
    name: 'Forest Goblin Boss',
    nameEs: 'Jefe Goblin Silvano',
    role: 'character',
    pointsPerModel: 15,
    // Book p.80 "Jefes": M10 HA3 HP4 F4 R3 H1 I3 A2 L5 (was mistranscribed as HP2/F3/I1)
    statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['og-forest-goblins', 'og-forest-goblin-spider-riders'],
    takesRegimentKit: true,
    mounts: [
      { ...GIANT_SPIDER_MOUNT, withRegiments: { ids: ['og-forest-goblin-spider-riders'] } },
    ],
    specialRules: ['Equipped as his regiment (Equipment List prices)', 'Leads a Forest Goblin regiment', 'Animosity', 'Fear Elves'],
  },
  {
    id: 'og-boss-night-goblin',
    name: 'Night Goblin Boss',
    nameEs: 'Jefe Goblin Nocturno',
    role: 'character',
    pointsPerModel: 15,
    // Book p.80 "Jefes": M10 HA3 HP4 F4 R3 H1 I3 A2 L5 (was mistranscribed as HP2/F3/I1)
    statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 },
    isCharacter: true,
    characterRank: 'champion',
    // p.85 gives the Squig Hunters and the Nets & Clubs mob a Boss too; p.86 gives the Squig Hoppers none.
    leads: ['og-night-goblins', 'og-night-goblin-nets-clubs', 'og-squig-hunters'],
    takesRegimentKit: true,
    specialRules: ['Equipped as his regiment (Equipment List prices)', 'Leads a Night Goblin regiment', 'Animosity', 'Fear Elves', 'Hatred of Dwarfs'],
  },

  // ----- Shamanes (Wizards) — wizard1 -----
  {
    id: 'og-shaman-orc',
    name: 'Orc Shaman',
    nameEs: 'Shaman Orco',
    role: 'character',
    pointsPerModel: 57,
    // Book p.81 "Shamanes Orcos", level-1 "Shaman" row: M10 HA3 HP3 F3 R5 H1
    // I3 A1 L7. Levels 2-4 replace the whole profile (see ORC_SHAMAN_LEVELS).
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 5, W: 1, I: 3, A: 1, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['waaagh'],
    options: [...ORC_SHAMAN_LEVELS, ...OG_SHAMAN_EQUIPMENT],
    mounts: ORC_MOUNTS,
    specialRules: ['Equipment limited to what his troop type may take', 'Wizard (Waaagh! Magic)', 'Animosity', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-shaman-savage-orc',
    name: 'Savage Orc Shaman',
    nameEs: 'Shaman Orco Salvaje',
    role: 'character',
    pointsPerModel: 59,
    // Book p.81 note: "Los Orcos Salvajes usan los atributos de los Shamanes
    // Orcos" — the level-1 base is the same "Shaman" row as the Orc Shaman
    // (M10 HA3 HP3 F3 R5 H1 I3 A1 L7), and levels 2-4 replace the profile via
    // SAVAGE_ORC_SHAMAN_LEVELS. A previous transcription used S4/W2 (the
    // level-2 "Paladín Shaman" row, attributed to bestiary p.59) — the army
    // list's per-level table is authoritative here (OLD-12).
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 5, W: 1, I: 3, A: 1, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['waaagh'],
    options: [...SAVAGE_ORC_SHAMAN_LEVELS, ...OG_SHAMAN_EQUIPMENT],
    mounts: ORC_MOUNTS,
    // Book p.19: joining a Savage Orc unit (Warriors or Boar Boyz) grants him an
    // extra magic card (his alone) and upgrades the war-paint ward to 5+ for both
    // the Shaman and the unit's warriors.
    specialRules: ['Equipment limited to what his troop type may take', 'Wizard (Waaagh! Magic)', 'Animosity', 'Frenzy (Savage Orcs)', '6+ ward save (war paint)', 'Joined to a Savage Orc unit: gains an extra magic card (usable only by him)', 'Joined to a Savage Orc unit: 5+ ward save for the Shaman and the unit', 'May ride War Boar (+8 pts) or a monster/chariot'],
  },
  {
    id: 'og-shaman-goblin',
    name: 'Goblin Shaman',
    nameEs: 'Shaman Goblin',
    role: 'character',
    pointsPerModel: 28,
    // Book p.81 "Shamanes Goblins", level-1 "Shaman" row: M10 HA2 HP3 F3 R4
    // H1 I3 A1 L5. Levels 2-4 replace the whole profile (GOBLIN_SHAMAN_LEVELS).
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 5 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['waaagh'],
    options: [...GOBLIN_SHAMAN_LEVELS, ...OG_SHAMAN_EQUIPMENT],
    mounts: GOBLIN_MOUNTS,
    specialRules: ['Equipment limited to what his troop type may take', 'Wizard (Waaagh! Magic)', 'Animosity', 'Fear Elves', 'May ride Giant Wolf (+4 pts) or a monster/chariot'],
  },
  {
    id: 'og-shaman-forest-goblin',
    name: 'Forest Goblin Shaman',
    nameEs: 'Shaman Goblin Silvano',
    role: 'character',
    pointsPerModel: 28,
    // Book p.81 "Shamanes Goblins" table: same rows as the Goblin Shaman
    // (level 1 base here; levels 2-4 via GOBLIN_SHAMAN_LEVELS).
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 5 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['waaagh'],
    options: [...GOBLIN_SHAMAN_LEVELS, ...OG_SHAMAN_EQUIPMENT],
    mounts: FOREST_GOBLIN_MOUNTS,
    // "Shamanes Goblins Silvanos", book printed p.19 (PDF p.21, offset +2):
    // spider venom lets him add +1 to his Mental Burst roll and, on a
    // natural 6, treats him as if he'd passed the Waaagh! check with no ill
    // effect (worst possible result is 2, "Estallido Mental" is impossible);
    // but any failed Waaagh! check (even one "saved" by that natural 6)
    // makes him stagger 2D6cm in a random (scatter die) direction.
    specialRules: ['Equipment limited to what his troop type may take', 'Wizard (Waaagh! Magic)', 'Animosity', 'Fear Elves', 'May ride Giant Spider (+4 pts) or a monster/chariot', 'Spider venom: +1 to the Mental Burst roll; a natural 6 counts as passing the Waaagh! check with no ill effect', 'Any failed Waaagh! check makes him stagger 2D6cm in a random direction'],
  },
  {
    id: 'og-shaman-night-goblin',
    name: 'Night Goblin Shaman',
    nameEs: 'Shaman Goblin Nocturno',
    role: 'character',
    pointsPerModel: 28,
    // Book p.81 "Shamanes Goblins" table: same rows as the Goblin Shaman
    // (level 1 base here; levels 2-4 via GOBLIN_SHAMAN_LEVELS).
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 5 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['waaagh'],
    options: [...GOBLIN_SHAMAN_LEVELS, ...OG_SHAMAN_EQUIPMENT],
    mounts: NIGHT_GOBLIN_MOUNTS,
    // "Shamanes Goblins Nocturnos", book printed p.18 (PDF p.20, offset +2):
    // carries one Shaman Mushroom per wizard level (each usable once per
    // battle); eating one at the start of a Magic phase grants 1D6 extra
    // cards for him alone; that phase, a Waaagh! check (if forced) suffers
    // -1 on the Mental Burst table; and eating one lets him cast without
    // Orcs & Goblins nearby, though with no Waaagh! energy within 30cm he
    // still draws no ordinary Winds of Magic cards.
    specialRules: ['Equipment limited to what his troop type may take', 'Wizard (Waaagh! Magic)', 'Animosity', 'Fear Elves', 'Hatred of Dwarfs', 'Carries Shaman Mushrooms (1 per wizard level, each usable once per battle)', 'Eats a mushroom before the Magic phase: 1D6 extra magic cards, usable only by him', 'After eating a mushroom, -1 to the Mental Burst roll if he must test that phase', 'After eating a mushroom, may cast without Orcs & Goblins nearby (no energy source in 30cm = mushroom cards only)', 'May ride a monster or chariot only'],
  },

  // ----- Personajes Especiales (0-1 each) -----
  {
    id: 'og-azhag',
    name: 'Azhag the Slaughterer',
    nameEs: 'Azhag el Carnicero',
    role: 'character',
    pointsPerModel: 130,
    // PDF p.90: M10 HA6 HP6 F4 R5 H3 I5 A4 L10
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    lores: ['waaagh'],
    canBeGeneral: true,
    max: 1,
    // Orcos y Goblins p.90: Corona de la Hechicería +125, Serpiente Alada +180 (OLD-63).
    fixedMagicItems: [{ id: 'mi-crown-of-sorcery' }],
    fixedExtras: [{ id: 'winged-serpent', name: 'Winged Serpent', nameEs: 'Serpiente Alada', points: 180 }],
    profiles: [WINGED_SERPENT_PROFILE],
    specialRules: [
      'Special character (Orc Warboss)',
      'Light armour & shield',
      'Crown of Sorcery (+125 pts, mandatory): Wizard Level — Animosity aura within 12"',
      'Rides Winged Serpent (+180 pts)',
      'Up to 3 magic items',
    ],
  },
  {
    id: 'og-oglok',
    name: "Oglok the 'Orrible",
    nameEs: 'Oglok el Horrible',
    role: 'character',
    pointsPerModel: 90,
    // PDF p.90: M10 HA6 HP5 F4 R5 H2 I4 A4 L9
    statLine: { M: 4, WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 4, Ld: 9 },
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    max: 1,
    mounts: ORC_SPECIAL_MOUNTS,
    specialRules: [
      'Special character (Orc Big Boss)',
      'Light armour & shield',
      'May ride War Boar (+8 pts), a monster or a chariot',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'og-grom',
    name: 'Grom the Paunch of Misty Mountain',
    nameEs: 'Grom el Panzudo de la Montaña de la Niebla',
    role: 'character',
    pointsPerModel: 80,
    // PDF p.91: M10 HA5 HP6 F4 R4 H3 I5 A4 L7
    statLine: { M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 7 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Orcos y Goblins p.91: Hacha de Grom +50, Niblit +65 con el Estandarte de Batalla,
    // Carruaje +62 (OLD-63).
    fixedMagicItems: [{ id: 'mi-elf-biter-the-axe-of-grom' }],
    fixedExtras: [
      { id: 'niblit', name: 'Niblit, with the army Battle Standard', nameEs: 'Niblit, con el Estandarte de Batalla', points: 65 },
      { id: 'wolf-chariot', name: 'Wolf Chariot', nameEs: 'Carruaje de lobos', points: 62 },
    ],
    // Orcos y Goblins p.91 (OLD-71): "Niblit 10 3 4 4 3 1 3 2 5", M10cm = 4".
    // Orcos y Goblins p.91 (OLD-73): "Carruaje - - - 7 7 3 1 - -" and, for the three wolves that draw
    // it, "Lobo Gigante 22 4 0 3 4 1 3 1 3" (T 4 here; T 3 on the generic chariot, p.88).
    profiles: [
      { name: 'Niblit', statLine: { M: 4, WS: 3, BS: 4, S: 4, T: 3, W: 1, I: 3, A: 2, Ld: 5 } },
      { name: 'Wolf Chariot', nameEs: 'Carruaje', statLine: CHARIOT_CHASSIS_STATS },
      { name: 'Giant Wolf', nameEs: 'Lobo Gigante', statLine: { M: 9, WS: 4, BS: 0, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 3 } },
    ],
    // Orcos y Goblins p.91 (OLD-72): "Niblit puede llevar un único objeto mágico". He carries the
    // army battle standard, so a magic banner is legal for him.
    companionMagicItems: { name: 'Niblit', slots: 1, isBSB: true },
    specialRules: [
      'Special character (Goblin Warboss)',
      'Light armour & Hacha de Grom (great axe, +50 pts, mandatory)',
      'Regeneration (as a Troll)',
      'Niblit, standard-bearer (+65 pts, mandatory companion)',
      'Rides Wolf Chariot (+62 pts)',
      'Up to 3 magic items',
    ],
  },
  {
    id: 'og-gorbad',
    name: 'Gorbad Ironclaw',
    nameEs: 'Gorbad Garra de Hierro',
    role: 'character',
    pointsPerModel: 120,
    // PDF p.91: M10 HA6 HP6 F4 R5 H3 I5 A4 L10 (on boar: use Boar M)
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Orcos y Goblins p.91: Morgor la Mutiladora +125. The War Boar prints no cost (OLD-63).
    fixedMagicItems: [{ id: 'mi-morgor-the-mutilator' }],
    profiles: [WAR_BOAR_PROFILE],
    specialRules: [
      'Special character (Orc Warboss)',
      'Light armour & Morgor la Mutiladora (great axe, +125 pts, mandatory)',
      'Rides War Boar',
      'Up to 3 magic items',
    ],
  },
  {
    id: 'og-gorfang',
    name: 'Gorfang Rotgut',
    nameEs: 'Gorfang Rotgut',
    role: 'character',
    pointsPerModel: 90,
    // PDF p.92: M10 HA5 HP5 F5 R5 H3 I4 A3 L8
    statLine: { M: 4, WS: 5, BS: 5, S: 5, T: 5, W: 3, I: 4, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'hero',
    // Orcos y Goblins p.92 (OLD-73): "como un Gran Jefe o Señor de la Guerra Orco"; he keeps the
    // two magic items the page prints, whatever the rank.
    canBeGeneral: true,
    max: 1,
    mounts: ORC_SPECIAL_MOUNTS,
    specialRules: [
      'Special character (Orc Big Boss)',
      'Light armour, shield & a huge sword',
      'Hatred of Dwarfs',
      'May ride War Boar (+8 pts), a monster or a chariot',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'og-morglum',
    name: 'Morglum Necksnapper',
    nameEs: 'Morglum Quiebracuellos',
    role: 'character',
    pointsPerModel: 150,
    // PDF p.92: M10 HA7 HP6 F5 R5 H3 I5 A4 L10
    statLine: { M: 4, WS: 7, BS: 6, S: 5, T: 5, W: 3, I: 5, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    mounts: ORC_SPECIAL_MOUNTS,
    specialRules: [
      'Special character (Black Orc Warboss)',
      'Light armour & an axe in each hand',
      'Immune to psychology',
      'May ride War Boar (+8 pts), a monster or a chariot',
      'Up to 3 magic items',
    ],
  },
  {
    id: 'og-skarsnik',
    name: 'Skarsnik, Warlord of the Eight Peaks',
    nameEs: 'Skarsnik, Señor de la Guerra de los Ocho Picos',
    role: 'character',
    pointsPerModel: 80,
    // PDF p.93: M10 HA5 HP6 F4 R4 H3 I6 A4 L9
    statLine: { M: 4, WS: 5, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 9 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Orcos y Goblins p.93: Pincho de Skarsnik +75, Gobbla +50; a Boar or Wolf Chariot (OLD-63).
    fixedMagicItems: [{ id: 'mi-skarsniks-prodder' }],
    fixedExtras: [{ id: 'gobbla', name: 'Gobbla', nameEs: 'Gobbla', points: 50 }],
    mounts: [ORC_BOAR_CHARIOT_MOUNT, GOBLIN_WOLF_CHARIOT_MOUNT],
    specialRules: [
      'Special character (Night Goblin Warboss)',
      'Light armour',
      "Skarsnik's Prodder (+75 pts, mandatory magic item)",
      'Accompanied by Gobbla, giant cave squig (+50 pts)',
      'May ride a chariot',
      'Up to 3 magic items',
    ],
  },

  // ===== PEÑAS — Regiments (25%+) =====

  // --- Cavalry / Mounted ---
  {
    id: 'og-savage-boar-boyz',
    championKit: ['shield'],
    name: 'Savage Orc Boar Boyz',
    nameEs: 'Orcos Salvajes Jinetes de Jabalí',
    role: 'regiment',
    pointsPerModel: 25,
    // PDF p.82: rider M10 HA3 HP3 F3 R4 H1 I2 A1 L7; Boar M18 HA4 HP0 F3 R4 H1 I3 A1 L3
    // OLD-49 — the rider row keeps its own M 10cm = 4"; the boar's 7" is the mount row.
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    mount: WAR_BOAR_PROFILE,
    minSize: 5,
    options: [SPEARS_2, BOW_4],
    specialRules: ['Animosity', 'Frenzy (Savage Orcs)', 'War Boar mount (save 3+)', 'Boar charge (S+2)', 'Obstinate boar (-1 Ld to rider)', '6+ ward save (war paint)', 'May carry a magic standard'],
  },
  {
    id: 'og-orc-boar-boyz',
    championKit: ['light-armour', 'shield'],
    name: 'Orc Boar Boyz',
    nameEs: 'Orcos Jinetes de Jabalí',
    role: 'regiment',
    pointsPerModel: 27,
    // PDF p.82: rider M10 HA4 HP3 F3 R4 H1 I2 A1 L7; Boar M18 HA4 HP0 F3 R4 H1 I3 A1 L3 — cavalry M=7"
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    mount: WAR_BOAR_PROFILE,
    minSize: 5,
    options: [SPEARS_2],
    specialRules: ['Animosity', 'War Boar mount (save 3+)', 'Boar charge (S+2)', 'Obstinate boar (-1 Ld to rider)', 'Light armour & shield', 'May carry a magic standard'],
  },
  {
    id: 'og-goblin-wolf-riders',
    championKit: [],
    name: 'Goblin Wolf Riders',
    nameEs: 'Goblins Jinetes de Lobo',
    role: 'regiment',
    pointsPerModel: 9,
    // PDF p.82: rider M10 HA2 HP3 F3 R3 H1 I2 A1 L5; Wolf M22 HA4 HP0 F3 R3 H1 I3 A1 L3 — cavalry M=9"
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    mount: { name: 'Giant Wolf', nameEs: 'Lobo Gigante', statLine: GIANT_WOLF_STATS },
    minSize: 5,
    options: [SPEARS_1, SHORTBOW_1, LIGHT_ARMOUR_2, SHIELD_1],
    specialRules: ['Animosity', 'Fear Elves', 'Giant Wolf mount (save 6+)', 'Fast cavalry'],
  },
  {
    id: 'og-forest-goblin-spider-riders',
    championKit: [],
    name: 'Forest Goblin Spider Riders',
    nameEs: 'Goblins Silvanos Jinetes de Araña',
    role: 'regiment',
    pointsPerModel: 9,
    // PDF p.83: rider M10 HA2 HP3 F3 R3 H1 I2 A1 L5; Spider M18 — cavalry M=7"
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    mount: { name: 'Giant Spider', nameEs: 'Araña Gigante', statLine: GIANT_SPIDER_STATS },
    minSize: 5,
    options: [SHIELD_1, SPEARS_1, SHORTBOW_1],
    specialRules: ['Animosity', 'Fear Elves', 'Giant Spider mount (save 6+)', 'Move through woods/terrain freely'],
  },

  // --- Infantry ---
  {
    id: 'og-big-uns',
    championKit: [],
    name: "Orc Big 'Uns",
    nameEs: 'Orcos Grandotes',
    role: 'regiment',
    pointsPerModel: 6.5,
    // PDF p.83: M10 HA4 HP3 F4 R4 H1 I3 A1 L7
    statLine: { M: 4, WS: 4, BS: 3, S: 4, T: 4, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    options: [SHIELD_1, LIGHT_ARMOUR_2, TWO_HAND_2, ADD_HAND_WEAPON_1, BOW_2],
    specialRules: ['0-1 unit', 'Animosity', 'Hand weapon', 'May carry a magic standard'],
  },
  {
    id: 'og-orc-boyz',
    championKit: [],
    name: 'Orc Warriors',
    nameEs: 'Guerreros Orcos',
    role: 'regiment',
    pointsPerModel: 5.5,
    // PDF p.83: M10 HA3 HP3 F3 R4 H1 I2 A1 L7
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    minSize: 5,
    options: [LIGHT_ARMOUR_2, SHIELD_1, TWO_HAND_2, HALBERD_2, SPEARS_1, ADD_HAND_WEAPON_1],
    specialRules: ['Animosity', 'Hand weapon', 'May carry a magic standard'],
  },
  {
    id: 'og-arrer-boyz',
    championKit: ['bow'],
    name: 'Orc Archers',
    nameEs: 'Arqueros Orcos',
    role: 'regiment',
    pointsPerModel: 7.5,
    // PDF p.83: M10 HA3 HP3 F3 R4 H1 I2 A1 L7
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    minSize: 5,
    options: [LIGHT_ARMOUR_2, SHIELD_1, CROSSBOW_1],
    specialRules: ['Animosity', 'Hand weapon & bow'],
  },
  {
    id: 'og-black-orcs',
    championKit: ['light-armour'],
    name: 'Black Orcs',
    nameEs: 'Orcos Negros',
    role: 'regiment',
    pointsPerModel: 9,
    // PDF p.84: M10 HA4 HP3 F4 R4 H1 I2 A1 L8
    statLine: { M: 4, WS: 4, BS: 3, S: 4, T: 4, W: 1, I: 2, A: 1, Ld: 8 },
    minSize: 5,
    max: 1,
    options: [TWO_HAND_2, HALBERD_2, SPEARS_1, ADD_HAND_WEAPON_1, SHIELD_1],
    specialRules: ['0-1 unit', 'Immune to Animosity', 'Light armour & hand weapon', 'May carry a magic standard'],
  },
  {
    id: 'og-savage-orcs',
    championKit: [],
    name: 'Savage Orcs',
    nameEs: 'Orcos Salvajes',
    role: 'regiment',
    pointsPerModel: 7.5,
    // PDF p.84: M10 HA3 HP3 F3 R4 H1 I2 A1 L7
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    minSize: 5,
    options: [SHIELD_1, TWO_HAND_2, ADD_HAND_WEAPON_1, BOW_2],
    specialRules: ['Animosity', 'Frenzy (Savage Orcs)', '6+ ward save (war paint)', 'Primitive weapon (no armour)', 'May carry a magic standard'],
  },
  {
    id: 'og-goblins',
    championKit: [],
    name: 'Goblins',
    nameEs: 'Goblins',
    role: 'regiment',
    pointsPerModel: 2.5,
    // PDF p.84: M10 HA2 HP3 F3 R3 H1 I2 A1 L5
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    minSize: 5,
    options: [SHIELD_HALF, LIGHT_ARMOUR_1, TWO_HAND_1, HALBERD_1, SPEARS_HALF, SHORTBOW_HALF],
    specialRules: ['Animosity', 'Fear Elves', 'Hand weapon', 'May carry a magic standard'],
  },
  {
    id: 'og-forest-goblins',
    championKit: [],
    name: 'Forest Goblins',
    nameEs: 'Goblins Silvanos',
    role: 'regiment',
    pointsPerModel: 2.5,
    // PDF p.84: M10 HA2 HP3 F3 R3 H1 I2 A1 L5
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    minSize: 5,
    options: [SHIELD_HALF, TWO_HAND_1, SPEARS_HALF, SHORTBOW_HALF],
    specialRules: ['Animosity', 'Fear Elves', 'Hand weapon (war axe or club)', 'May carry a magic standard'],
  },
  {
    id: 'og-night-goblins',
    championKit: [],
    name: 'Night Goblins',
    nameEs: 'Goblins Nocturnos',
    role: 'regiment',
    pointsPerModel: 2.5,
    // PDF p.85: M10 HA2 HP3 F3 R3 H1 I2 A1 L5
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    minSize: 5,
    options: [SHIELD_HALF, TWO_HAND_1, HALBERD_1, SPEARS_HALF, SHORTBOW_HALF],
    specialRules: ['Animosity', 'Fear Elves', 'Hatred of Dwarfs', 'Hand weapon', 'May hide up to 3 Fanatics in unit', 'May carry a magic standard'],
  },
  {
    id: 'og-squig-hunters',
    championKit: [],
    name: 'Night Goblin Squig Hunters',
    nameEs: 'Cazadores de Garrapatos Goblins Nocturnos',
    role: 'regiment',
    pointsPerModel: 4,
    // PDF p.85: 8 pts per pair of Hunters, and a pair "cuenta como dos miniaturas", so 4 per
    // model of the size. The Cave Squigs (20 pts each) cannot be bought here yet.
    // Goblin Nocturno: M10 HA2 HP3 F3 R3 H1 I2 A1 L5; Squig: M5D6 HA4 HP0 F5 R3 H1 I5 A2 L2
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      '0-1 unit; requires at least one Night Goblin unit',
      '8 pts per pair of Night Goblin Hunters / 20 pts per Cave Squig',
      'Cave Squig: M5D6 WS4 BS0 S5 T3 W1 I5 A2 Ld2',
      'Fear Elves',
      'Hatred of Dwarfs',
      'Squig prods',
    ],
  },
  {
    id: 'og-night-goblin-nets-clubs',
    championKit: [],
    name: 'Night Goblins with Nets & Clubs',
    nameEs: 'Goblins Nocturnos con Redes y Garrotes',
    role: 'regiment',
    pointsPerModel: 3.5,
    // PDF p.85: M10 HA2 HP3 F3 R3 H1 I2 A1 L5
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    minSize: 5,
    max: 1,
    specialRules: [
      '0-1 unit; requires at least one Night Goblin unit',
      'Equipped with Nets (initiative bonus, immobilise) and/or Clubs (+1 S)',
      'Fear Elves',
      'Hatred of Dwarfs',
    ],
  },
  {
    id: 'og-night-goblin-fanatics',
    name: 'Night Goblin Fanatics',
    nameEs: 'Goblins Nocturnos Fanáticos',
    role: 'regiment',
    pointsPerModel: 30,
    // OLD-43 — bestiary, printed p.66 = PDF 68, under headers M HA HP F R H I A L:
    //   "Goblin Fanático  5D6  Especial  5  3  1  -  1D3  -"
    // "Especial" spans the HA/HP pair (HA = Especial, HP blank), and M, I and L
    // are printed as dashes. Only F5 R3 H1 are numbers. The previous comment here
    // ("PDF p.85: M5D6 Especial F5 R3 H1 I1D6 A- L-") was mis-transcribed — it had
    // I and A swapped — and labelled a printed page as a PDF page.
    // M is 5D6 CENTIMETRES, per the rules text: "desplaza la miniatura en esa
    // dirección el equivalente del resultado en centímetros". A dice expression
    // cannot be converted to inches, so the unit is stated in the token.
    //
    // ATTACKS comes from the ARMY LIST, not the bestiary row above. The book
    // contradicts itself here: the bestiary (printed p.66) prints 1D3, the army
    // list (printed p.85 = PDF 87) prints 1D6. Both were read at 400dpi and
    // both are legible — the book disagrees with itself, it is not a bad scan.
    // OLD-45: the owner settled it for the army list, so A is 1D6.
    //
    // That ruling covers this row and nothing else — bestiary-vs-list conflicts
    // are decided case by case, never by precedent. Before this, the column
    // showed "?" while the case was open, which had already replaced an
    // invented A: 1 that was wrong under both readings.
    statLine: { S: 5, T: 3, W: 1 },
    statNotes: { M: '5D6cm', WS: 'Special', BS: '–', I: '–', A: '1D6', Ld: '–' },
    statNotesEs: { WS: 'Especial' },
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Up to 3 hidden in each Night Goblin unit',
      // OLD-43 — "5D6cm", not the 5D6" this line used to claim: the book's
      // MOVIMIENTO rule (printed p.66) says the roll moves the model "el
      // equivalente del resultado en centímetros". Kept in step with the M
      // token in `statNotes` above, which the card renders right beside it.
      'Move 5D6cm (random each turn); S5 ball & chain; D6 wounds per model hit',
      'Released automatically when enemy comes within 8"',
      'Cannot be in Squig Hunter or Nets & Clubs units',
    ],
  },
  {
    id: 'og-squig-hoppers',
    name: 'Night Goblin Squig Hoppers',
    nameEs: 'Jinetes de Garrapatos Saltarines Goblins Nocturnos',
    role: 'regiment',
    pointsPerModel: 25,
    // PDF p.86: Goblin Nocturno M10 HA2 HP3 F3 R3 H1 I2 A1 L5; Squig Saltarín M5D6 HA4 HP0 F5 R3 H1 I5 A2 L2
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Up to 5 per Night Goblin unit in the army',
      'Individual models — no command; move randomly like Fanatics',
      'Cave Squig: M5D6 WS4 BS0 S5 T3 W1 I5 A2 Ld2',
      'Fear Elves',
      'Hatred of Dwarfs',
    ],
  },

  {
    // OLD-22: Ogres are a mercenary regiment in the 5th-edition O&G book, not a
    // monster entry (they have no line in the Monsters table) — moved here from
    // the Monsters section, role changed from 'monster' to 'regiment'. Points,
    // stats and options are unchanged; they form a normal rank and file so
    // `noCommand` is intentionally left unset (see withCommandGroups).
    //
    // OLD-30: that move left `minSize: 1` behind from the Monster entry, which
    // let a "regiment" of one Ogre still buy the full command group. PDF p.82
    // (PEÑAS header) sets the floor at 5 models per unit "unless stated
    // otherwise"; on p.86 Giants, Trolls and Snotlings each state otherwise and
    // the Ogres entry does not, so the default applies → minSize: 5.
    id: 'og-ogres',
    name: 'Ogres',
    nameEs: 'Ogros',
    role: 'regiment',
    pointsPerModel: 40,
    // PDF p.86: M15 HA3 HP2 F4 R5 H3 I3 A2 L7
    statLine: { M: 6, WS: 3, BS: 2, S: 4, T: 5, W: 3, I: 3, A: 2, Ld: 7 },
    minSize: 5,
    options: [ADD_HAND_WEAPON_1, TWO_HAND_2, HALBERD_2, LIGHT_ARMOUR_2],
    specialRules: ['Causes fear', 'Hand weapon'],
  },
  {
    // OLD-27: Giants are a Regiments-section entry in the 5th-edition O&G book,
    // not a Monster — the book's Monsters table has no Giant line, and the
    // entry's own specialRules already say Giants "May form units of fewer than
    // 5", i.e. they can form actual multi-model units. Moved here from the
    // Monsters section, role changed from 'monster' to 'regiment'. Points,
    // statLine and specialRules are unchanged from before.
    //
    // minSize: "May form units of fewer than 5" only makes sense as an explicit
    // exemption from a normal regiment's 5-model minimum (ordinary regiments in
    // this file use `minSize: 5`), and Giants are called out as allowed all the
    // way down to a unit of 1 — so `minSize: 1`. Read directly off this entry's
    // own specialRules text already in the file, not an invented number.
    //
    // noCommand: true — a Giant is a single large monstrous individual model
    // (Large target, terror, special attacks stand in for normal weapon/armour
    // options; no shield/hand-weapon kit at all), not rank-and-file infantry
    // like `og-ogres` (an ordinary mercenary troop regiment, correctly left
    // WITHOUT `noCommand` in OLD-22). That puts Giants with the codebase's other
    // non-rank-and-file multi-model entries — `og-night-goblin-fanatics` and
    // `og-squig-hoppers`, both individual models with `noCommand: true` — rather
    // than with an equipped troop regiment, so a unit of Giants gets no auto
    // standard+musician.
    id: 'og-giant',
    name: 'Giant',
    nameEs: 'Gigante',
    role: 'regiment',
    pointsPerModel: 200,
    // PDF p.86: M15 HA3 HP3 F7 R6 H6 I3 A– L6 (special attacks)
    statLine: { M: 6, WS: 3, BS: 3, S: 7, T: 6, W: 6, I: 3, A: 1, Ld: 6 },
    minSize: 1,
    noCommand: true,
    specialRules: ['Large target', 'Causes terror', 'Special attacks (club, jump, etc.)', 'May form units of fewer than 5'],
  },
  {
    // OLD-28: Trolls are a Peñas (Regiments) entry, not a Monster — the book's
    // own CONTENIDO page (printed p.2) lists "TROLLS ... 86" and "SNOTLINGS ...
    // 86" under PEÑAS, while LISTA DE MONSTRUOS is a separate section on p.89.
    // Same mistake OLD-27 fixed for the Giant. As a Monster this entry was also
    // a single-model one, so `entryPoints` ignored `size` entirely and three
    // Trolls cost 65 pts; as a regiment they cost 65 each, as the book prices
    // them ("65 puntos por miniatura"). Points and statLine are unchanged.
    //
    // minSize: 1 — p.86: "el número de Trolls en una unidad puede ser inferior
    // al mínimo normal de cinco miniaturas [...] Podrías, por ejemplo, tener
    // sólo un Troll en tu ejército y contaría como una unidad él solo." (The
    // book's unit-count-per-army-size table on the same page — 1-5 Trolls = 1
    // unit, 6-10 = up to 2, etc. — is not modelled: the app has no rule shape
    // for it, and the printed ranges overlap. See source/transcribed.)
    //
    // noCommand: true — the same criterion OLD-27 used for the Giant. The book
    // gives Trolls no equipment at all ("Los Trolls no necesitan armas para
    // luchar, aunque a menudo llevan un gran garrote") and no OPCIONES line, so
    // this is not the equipped rank-and-file troop regiment `og-ogres` is (hand
    // weapon plus four equipment options, command group deliberately kept in
    // OLD-22/OLD-30) — a standard bearer would be priced at 2x an unequipped
    // 65-pt monster, a cost the book never prints.
    id: 'og-trolls',
    name: 'Trolls',
    nameEs: 'Trolls',
    role: 'regiment',
    pointsPerModel: 65,
    // PDF p.86 and Bestiary p.75: M15 HA3 HP1 F5 R4 H3 I1 A3 L4
    statLine: { M: 6, WS: 3, BS: 1, S: 5, T: 4, W: 3, I: 1, A: 3, Ld: 4 },
    minSize: 1,
    noCommand: true,
    options: [TROLL_TYPE_COMMON, TROLL_TYPE_RIVER, TROLL_TYPE_STONE],
    specialRules: [
      'Causes fear', 'Stupidity', 'Regeneration', 'Vomit attack (S5, no armour save)',
      'A unit must be all of one troll type', 'May form units of fewer than 5',
    ],
  },
  {
    // OLD-28: Snotlings likewise move from Monsters to Peñas (book CONTENIDO,
    // printed p.2: "SNOTLINGS ... 86"). Points (15 per BASE) and statLine are
    // unchanged; as with the Trolls, the old `role: 'monster'` meant a unit of
    // several bases was priced as one.
    //
    // minSize: 1 — p.86 organises them by bases and a single base "contará como
    // una unidad por sí misma". The per-base unit-count table is not modelled.
    //
    // noCommand: true — Bestiary p.72 (OFICIALES): "Los héroes no pueden ni
    // unirse ni actuar como oficiales de las unidades de Snotlings; estos luchan
    // como una masa de Snotlings desordenada, y están demasiado excitados como
    // para entender incluso las órdenes más simples." A standard bearer and a
    // musician exist to pass on exactly those orders.
    //
    // The old specialRules claimed "9 models per base"; that number is in
    // neither p.86 nor the Bestiary (p.72 says only that a base holds several
    // Snotlings and is used as a single creature with multiple attacks and
    // wounds), so it is replaced here with the book's own wording.
    id: 'og-snotlings',
    name: 'Snotlings',
    nameEs: 'Snotlings',
    role: 'regiment',
    pointsPerModel: 15,
    // PDF p.86 and Bestiary p.72: M10 HA2 HP2 F1 R1 H3 I3 A3 L4 (per base)
    statLine: { M: 4, WS: 2, BS: 2, S: 1, T: 1, W: 3, I: 3, A: 3, Ld: 4 },
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Cost is per Snotling base',
      'A base fights as one creature with multiple attacks and wounds, at full effect until it loses them all',
      'Immune to Animosity',
      'Imitates the nearest Orc or Goblin unit and stays within 30cm of it',
      'Characters may not join or lead the unit',
    ],
  },

  // ===== MÁQUINAS DE GUERRA — War machines (0-25%) =====
  {
    id: 'og-rock-lobber-small',
    name: 'Rock Lobber (Small)',
    nameEs: 'Lanzador de Rocas Pequeño',
    role: 'warmachine',
    pointsPerModel: 66.5,
    // PDF p.87: Lanzador de Rocas (machine stats: S7, 3 Orc crew); crew M10 HA3 HP3 F3 R4 H1 I2 A1 L7
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    // OLD-25: the crew's light armour is now a real priced option, not a note.
    options: [WAR_MACHINE_CREW_LIGHT_ARMOUR],
    specialRules: ['War machine; requires an Orc unit', 'Stone thrower 120cm, S7, D3 wounds per hit', '3 Orc crew'],
  },
  {
    id: 'og-rock-lobber-large',
    name: 'Rock Lobber (Large)',
    nameEs: 'Lanzador de Rocas Grande',
    role: 'warmachine',
    pointsPerModel: 96.5,
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    // OLD-25: the crew's light armour is now a real priced option, not a note.
    options: [WAR_MACHINE_CREW_LIGHT_ARMOUR],
    specialRules: ['War machine; requires an Orc unit', 'Stone thrower 150cm, S10, D6 wounds per hit', '3 Orc crew'],
  },
  {
    id: 'og-spear-chukka',
    name: 'Spear Chukka',
    nameEs: 'Lanzavirotes',
    role: 'warmachine',
    pointsPerModel: 46.5,
    // PDF p.87: machine S7; crew M10 HA3 HP3 F3 R4 H1 I2 A1 L7
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    // OLD-25: the crew's light armour is now a real priced option, not a note.
    options: [WAR_MACHINE_CREW_LIGHT_ARMOUR],
    specialRules: ['War machine; requires an Orc unit', 'Bolt thrower 120cm, S5-1 per rank, D4 wounds', '3 Orc crew'],
  },
  {
    id: 'og-snotling-pump-wagon',
    name: 'Snotling Pump Wagon',
    nameEs: 'Vagoneta de Ataque Snotling',
    role: 'warmachine',
    pointsPerModel: 40,
    // PDF p.87: Vagoneta M5D6 S7 R7 H3; Snotling crew M10 HA2 HP2 F1 R1 I3 A3 L4
    statLine: { M: 4, WS: 2, BS: 2, S: 1, T: 1, W: 3, I: 3, A: 3, Ld: 4 },
    specialRules: ['War machine; requires a Goblin unit', 'Moves 5D6"', 'D4 impact hits S7; no save', 'Crewed by Snotlings (immune to Animosity)'],
  },
  {
    id: 'og-doom-diver',
    name: 'Doom Diver Catapult',
    nameEs: 'Catapulta de Goblins Voladores',
    role: 'warmachine',
    pointsPerModel: 100,
    // PDF p.88: Catapulta stats: Direct hit S10 D6 wounds; other hits S5 1 wound save -2
    // Goblin Volador (crew): M10 HA2 HP3 F3 R3 H1 I2 A1 L5
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    specialRules: ['War machine; requires a (non-Night/Forest) Goblin unit', 'Direct hit S10 / D6 wounds; other hits S5 / 1 wound, save -2', 'Guided flight (Goblin Volador)'],
  },

  // --- Chariots (role: 'chariot', counts against 0-25% war machines) ---
  {
    id: 'og-orc-boar-chariot',
    name: 'Orc Boar Chariot',
    nameEs: 'Carruaje de Jabalíes Orco',
    role: 'chariot',
    pointsPerModel: 81,
    baseCrew: 2,
    // PDF p.88: Orc crew M10 HA3 HP3 F3 R4 H1 I2 A1 L7; Boar M18; Chariot F7 R7 H3 I1
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 7 },
    profiles: [
      { name: 'Chariot', nameEs: 'Carro', statLine: CHARIOT_CHASSIS_STATS },
      { name: '2 War Boars', nameEs: '2 Jabalíes de Guerra', statLine: WAR_BOAR_STATS, specialRules: ['Boar charge (S+2)', 'Tough hide (+1 armour save)'] },
    ],
    specialRules: [
      'Requires an Orc unit',
      'Chariot T7 W3; pulled by 2 War Boars; 2 Orc crew (swords & light armour)',
      'May carry a magic standard',
    ],
    options: [ORC_CHARIOT_CREW3, ORC_CHARIOT_CREW4, ORC_CHARIOT_SHIELDS, ORC_CHARIOT_BOWS, ORC_CHARIOT_SCYTHES],
  },
  {
    id: 'og-goblin-wolf-chariot',
    name: 'Goblin Wolf Chariot',
    nameEs: 'Carruaje de Lobos Goblin',
    role: 'chariot',
    pointsPerModel: 65,
    baseCrew: 2,
    // PDF p.88: Goblin crew M10 HA2 HP3 F3 R3 H1 I2 A1 L5; Wolf M22; Chariot F7 R7 H3 I1
    statLine: { M: 4, WS: 2, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 5 },
    profiles: [
      { name: 'Chariot', nameEs: 'Carro', statLine: CHARIOT_CHASSIS_STATS },
      { name: '2 Giant Wolves', nameEs: '2 Lobos Gigantes', statLine: GIANT_WOLF_STATS },
    ],
    specialRules: [
      'Requires a Goblin unit',
      'Chariot T7 W3; pulled by 2 Giant Wolves; 2 Goblin crew (swords & light armour)',
      'May carry a magic standard',
    ],
    options: [
      GOBLIN_CHARIOT_CREW3, GOBLIN_CHARIOT_CREW4, GOBLIN_CHARIOT_WOLF3,
      GOBLIN_CHARIOT_SHIELDS, GOBLIN_CHARIOT_BOWS, GOBLIN_CHARIOT_SCYTHES,
    ],
  },

  // ===== MONSTRUOS — Monsters (0-25%) =====
  {
    id: 'og-giant-spiders',
    name: 'Giant Spiders',
    nameEs: 'Arañas Gigantescas',
    role: 'monster',
    pointsPerModel: 50,
    // PDF p.89: M12 HA3 HP0 F5 R4 H4 I1 A2 L— (Ld5 from army list context)
    // Bestiary p.73: M18 HA3 HP0 F4 R3 H1 I1 A1 L5 (that's the mount profile)
    // Army list p.89: Arañas Gigantescas M12 HA3 HP0 F5 R4 H4 I1 A2 L7
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: ['Causes fear', 'Move through woods/terrain freely'],
  },
  {
    id: 'og-basilisk',
    name: 'Basilisk',
    nameEs: 'Basilisco',
    role: 'monster',
    pointsPerModel: 150,
    // PDF p.89: M10 HA3 HP0 F4 R4 H2 I4 A3 L6
    statLine: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    specialRules: ['Petrifying gaze'],
  },
  {
    id: 'og-giant-scorpion',
    name: 'Giant Scorpion',
    nameEs: 'Escorpión Gigante',
    role: 'monster',
    pointsPerModel: 50,
    // PDF p.89: M12 HA3 HP0 F5 R4 H4 I1 A2 L7
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: ['Poisoned attacks'],
  },
  {
    id: 'og-swarms',
    name: 'Swarms',
    nameEs: 'Enjambres',
    role: 'monster',
    pointsPerModel: 100,
    // PDF p.89: Ratas M15 HA3 HP0 F3 R2 H5 I1 A5 L10 (representative)
    statLine: { M: 6, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    specialRules: ['Rats/Toads/Lizards/Bats/Snakes/Insects/Scorpions variants', 'Immune to psychology'],
  },
  {
    id: 'og-griffon',
    name: 'Griffon',
    nameEs: 'Grifo',
    role: 'monster',
    pointsPerModel: 150,
    // PDF p.89: M15 HA5 HP0 F6 R5 H5 I7 A4 L8
    statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
    specialRules: ['Flying', 'Large target', 'Causes terror'],
  },
  {
    id: 'og-hydra',
    name: 'Hydra',
    nameEs: 'Hidra',
    role: 'monster',
    pointsPerModel: 225,
    // PDF p.89: M15 HA3 HP0 F5 R6 H7 I3 A5 L6
    statLine: { M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 },
    specialRules: ['Large target', 'Causes terror'],
  },
  {
    id: 'og-hippogriff',
    name: 'Hippogriff',
    nameEs: 'Hipogrifo',
    role: 'monster',
    pointsPerModel: 145,
    // PDF p.89: M20 HA5 HP0 F6 R5 H5 I6 A3 L8
    statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'og-manticore',
    name: 'Manticore',
    nameEs: 'Mantícora',
    role: 'monster',
    pointsPerModel: 200,
    // PDF p.89: M15 HA6 HP0 F7 R7 H5 I4 A4 L8
    statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
    specialRules: ['Flying', 'Large target', 'Causes terror'],
  },
  {
    id: 'og-chimera',
    name: 'Chimera',
    nameEs: 'Quimera',
    role: 'monster',
    pointsPerModel: 250,
    // PDF p.89: M15 HA4 HP0 F7 R6 H6 I4 A6 L8
    statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
    specialRules: ['Flying', 'Large target', 'Causes terror'],
  },
  {
    id: 'og-winged-serpent',
    name: 'Winged Serpent',
    nameEs: 'Serpiente Alada',
    role: 'monster',
    pointsPerModel: 180,
    // PDF p.89: M15 HA5 HP0 F5 R6 H4 I4 A3 L5
    statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
    specialRules: ['Flying', 'Large target', 'Causes terror', 'Tail sting (poison)', 'Scaly skin (5+ save)'],
  },
  {
    id: 'og-dragon',
    name: 'Dragon',
    nameEs: 'Dragón',
    role: 'monster',
    pointsPerModel: 450,
    // PDF p.89: M15 HA6 HP0 F6 R6 H7 I8 A7 L7
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
    specialRules: ['Flying', 'Causes terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'og-great-dragon',
    name: 'Great Dragon',
    nameEs: 'Gran Dragón',
    role: 'monster',
    pointsPerModel: 600,
    // PDF p.89: M15 HA7 HP0 F7 R7 H8 I8 A8 L8
    statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 },
    specialRules: ['Flying', 'Causes terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'og-emperor-dragon',
    name: 'Emperor Dragon',
    nameEs: 'Dragón Emperador',
    role: 'monster',
    pointsPerModel: 750,
    // PDF p.89: M15 HA8 HP0 F8 R8 H9 I6 A9 L9
    statLine: { M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 },
    specialRules: ['Flying', 'Causes terror', 'Large target', 'Breath weapon'],
  },
]

// --- Unit id sets used by war-machine / chariot selection requirements ---
const ORC_UNITS = [
  'og-orc-boyz', 'og-arrer-boyz', 'og-black-orcs', 'og-savage-orcs', 'og-big-uns',
  'og-orc-boar-boyz', 'og-savage-boar-boyz',
]
const GOBLIN_UNITS = [
  'og-goblins', 'og-forest-goblins', 'og-night-goblins', 'og-goblin-wolf-riders',
  'og-forest-goblin-spider-riders', 'og-night-goblin-nets-clubs',
]
const COMMON_GOBLIN_UNITS = ['og-goblins', 'og-goblin-wolf-riders']
const NIGHT_GOBLIN_UNITS = ['og-night-goblins']

type Dependency = NonNullable<SelectionRules['dependencies']>[number]

/**
 * Every Orc and Goblin character needs a mob of his own race in the army: the
 * Warlord and the Battle Standard Bearer (p.79), the Big Bosses (p.80), the Shamans
 * (p.81). The mobs of a race are those its Boss leads. A Boss is a regiment
 * champion: `leads` already covers him.
 */
const RACES = ['black-orc', 'orc', 'savage-orc', 'goblin', 'forest-goblin', 'night-goblin']
const mobsOf = (race: string): string[] => units.find((u) => u.id === `og-boss-${race}`)!.leads!
const needsMob = (unitId: string, race: string): Dependency[] =>
  units.flatMap((u) => (u.id === unitId ? [{ unitId, requiresAnyOf: mobsOf(race), labelEn: u.name, labelEs: u.nameEs ?? u.name }] : []))
const CHARACTER_MOBS: Dependency[] = [
  ...RACES.flatMap((race) => ['warboss', 'bsb', 'bigboss', 'shaman'].flatMap((rank) => needsMob(`og-${rank}-${race}`, race))),
  // The special characters' own pages, pp.90-92.
  ...['og-azhag', 'og-oglok', 'og-gorbad', 'og-gorfang'].flatMap((id) => needsMob(id, 'orc')),
  ...needsMob('og-grom', 'goblin'),
  ...needsMob('og-morglum', 'black-orc'),
]

export const ORCS_AND_GOBLINS: Army = {
  id: 'orcs-and-goblins',
  name: 'Orcs & Goblins',
  nameEs: 'Orcos y Goblins',
  composition: STANDARD_5E_COMPOSITION,
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    ratioCaps: [
      {
        unitId: 'og-squig-hoppers',
        countModels: true,
        perUnit: { ids: ['og-night-goblins', 'og-night-goblin-nets-clubs'], multiplier: 5 },
        labelEn: 'Night Goblin Squig Hoppers',
        labelEs: 'Jinetes de Garrapatos Saltarines Goblins Nocturnos',
      },
      {
        unitId: 'og-night-goblin-fanatics',
        countModels: true,
        perUnit: { ids: ['og-night-goblins'], multiplier: 3 },
        labelEn: 'Night Goblin Fanatics',
        labelEs: 'Goblins Nocturnos Fanáticos',
      },
    ],
    dependencies: [
      ...CHARACTER_MOBS,
      { unitId: 'og-rock-lobber-small', requiresAnyOf: ORC_UNITS, labelEn: 'Rock Lobber (Small)', labelEs: 'Lanzador de Rocas Pequeño' },
      { unitId: 'og-rock-lobber-large', requiresAnyOf: ORC_UNITS, labelEn: 'Rock Lobber (Large)', labelEs: 'Lanzador de Rocas Grande' },
      { unitId: 'og-spear-chukka', requiresAnyOf: ORC_UNITS, labelEn: 'Spear Chukka', labelEs: 'Lanzavirotes' },
      { unitId: 'og-orc-boar-chariot', requiresAnyOf: ORC_UNITS, labelEn: 'Orc Boar Chariot', labelEs: 'Carruaje de Jabalíes Orco' },
      { unitId: 'og-snotling-pump-wagon', requiresAnyOf: GOBLIN_UNITS, labelEn: 'Snotling Pump Wagon', labelEs: 'Vagoneta de Ataque Snotling' },
      { unitId: 'og-goblin-wolf-chariot', requiresAnyOf: GOBLIN_UNITS, labelEn: 'Goblin Wolf Chariot', labelEs: 'Carruaje de Lobos Goblin' },
      { unitId: 'og-doom-diver', requiresAnyOf: COMMON_GOBLIN_UNITS, labelEn: 'Doom Diver Catapult', labelEs: 'Catapulta de Goblins Voladores' },
      { unitId: 'og-squig-hunters', requiresAnyOf: NIGHT_GOBLIN_UNITS, labelEn: 'Night Goblin Squig Hunters', labelEs: 'Cazadores de Garrapatos Goblins Nocturnos' },
      { unitId: 'og-night-goblin-nets-clubs', requiresAnyOf: NIGHT_GOBLIN_UNITS, labelEn: 'Night Goblins with Nets & Clubs', labelEs: 'Goblins Nocturnos con Redes y Garrotes' },
      // OLD-26: Fanatics are always hidden inside a Night Goblin unit (p.85) —
      // they are never an independent army-list choice, so (like the ratioCap
      // above) a roster with Fanatics and no Night Goblin unit must be flagged.
      { unitId: 'og-night-goblin-fanatics', requiresAnyOf: NIGHT_GOBLIN_UNITS, labelEn: 'Night Goblin Fanatics', labelEs: 'Goblins Nocturnos Fanáticos' },
    ],
  },
}
