import type { Army, EquipmentOption, MountOption, StatLine, UnitProfile } from '../types'
import { STANDARD_5E_COMPOSITION } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'
import { SHIELD } from '../unitOptions'

// Chaos Dwarfs — data transcribed from the official Chaos Dwarfs army list
// (1995, by Rick Priestley & Grant Williams), the 4th/5th-edition
// army book. Points, profiles, equipment costs and 0-1 limits are taken directly
// from the book's army list (pp. 52-64) and bestiary (pp. 9-13).
//
// NOTE: the book gives Movement in centimetres; values here are converted to the
// inches used elsewhere in the app (8cm→3", 10→4, 12→5, 15→6, 20→8, 22→9).
// Stat columns in the book are M / HA(WS) / HP(BS) / F(S) / R(T) / H(W) / I / A / L(Ld).

const chaosDwarf = (over: Partial<StatLine> = {}): StatLine => ({
  M: 3, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 9, ...over,
})
const bullCentaur = (over: Partial<StatLine> = {}): StatLine => ({
  M: 8, WS: 4, BS: 3, S: 4, T: 4, W: 2, I: 3, A: 2, Ld: 9, ...over,
})
const hobgoblin = (over: Partial<StatLine> = {}): StatLine => ({
  M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 2, A: 1, Ld: 6, ...over,
})

// OLD-51 — bestiary printed p.9: the three rules every Chaos Dwarf carries.
// They belong to the DWARF models only: the book gives Bull Centaurs (p.10) and
// the Hobgoblin/Orc/Goblin troops (pp.11-13) their own pages with none of these,
// and the issue excludes them explicitly. Astragoth is also excluded from the
// first two: his own MOVIMIENTO rule (p.64) replaces them, giving him M 15cm, a
// 15cm charge, no march bonus and the ordinary 5D6 pursuit.
const CD_BESTIARY_RULES: string[] = [
  'Armour — moves 3" (8cm) whatever armour is worn',
  'Pursuit & Flight — pursues and flees 5D6 minus 3cm',
  'Magic — no Dwarf magic resistance; dispels like any other army',
]
const CD_SORCERER_RULE = 'Chaos Dwarf Sorcerers — their own deck of ten spell cards'

// OLD-52 — bestiary printed p.11: the three rules carried by every Hobgoblin
// regiment. The Sneaky Gitz get animosity and panic too (p.12 says they are
// affected "como los demás Hobgoblins") plus four rules of their own, but not
// the Black Orc officers clause, which p.12 does not repeat for them.
const HOBGOBLIN_RULES: string[] = [
  'Hobgoblin Animosity — other greenskins in the army pass their checks automatically',
  'Hobgoblin Panic — greenskins ignore fleeing Hobgoblins; Hobgoblins must test for them',
]
const BLACK_ORC_OFFICERS = 'Black Orc Officers — a Black Orc character will never lead a Hobgoblin unit'

// --- Army-specific equipment options (per-model costs, from the equipment list
//     p.55 and the per-unit option lines pp.58-60). Same `id` = mutually exclusive
//     slot reused across units at the unit's own price (cf. Dark Elves). ---
const LIGHT_ARMOUR_1: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 1 }
const LIGHT_ARMOUR_2: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 }
const SHIELD_HALF: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 0.5 }
const BOWS_2: EquipmentOption = { id: 'bows', name: 'Bows', pointsPerModel: 2 }
const SHORTBOW_1: EquipmentOption = { id: 'short-bow', name: 'Short bows', pointsPerModel: 1 }
const SHORTBOW_HALF: EquipmentOption = { id: 'short-bow', name: 'Short bows', pointsPerModel: 0.5 }
const TWO_HAND_2: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapons', pointsPerModel: 2 }
const TWO_HAND_1: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapons', pointsPerModel: 1 }
const HALBERD_2: EquipmentOption = { id: 'halberd', name: 'Halberds', pointsPerModel: 2 }
const HALBERD_1: EquipmentOption = { id: 'halberd', name: 'Halberds', pointsPerModel: 1 }
const SPEARS_1: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 1 }
const SPEARS_HALF: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 0.5 }
const ADD_HAND_WEAPON: EquipmentOption = { id: 'add-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 }

// --- Character equipment list (OLD-50) ------------------------------------
// Printed p.55 "VALORES EN PUNTOS DEL EQUIPO", read with the legend on printed
// p.54: an item marked * is not available to Chaos Dwarfs or Bull Centaurs, and
// one marked ** is not available to Chaos Dwarfs, Bull Centaurs or Hobgoblins.
//
// Each character box on pp.56-57 carries the same line: "puede equiparse con
// cualquier combinacion de armas y armadura permitida a cualquiera de los tipos
// de tropa de esta lista e incluida en la Lista del Equipo". Their EQUIPO line
// is a hand weapon ("Arma de mano: Hacha, Maza, Garrote, etc."), free and
// already part of every character, so only the paid rows appear here.
//
// Names are SINGULAR: a character is one model. The plural constants above are
// the regiments' per-model prices from the pp.58-60 OPCIONES lines, a different
// table that shares several ids.
//
// The ** rows are therefore bought by nobody in this army (barding 4, long bow
// 3, crossbow 3, repeater crossbow 4, cavalry lance 2), and the * rows only by
// the Hobgoblin characters. Light and heavy armour share `exclusiveGroup`
// 'armour': the Reglamento p.30 never wears both.
const CD_SHIELD: EquipmentOption = { id: 'shield', name: 'Shield', pointsPerModel: 1 }
const CD_LIGHT_ARMOUR: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 2, exclusiveGroup: 'armour' }
const CD_HEAVY_ARMOUR: EquipmentOption = { id: 'heavy-armour', name: 'Heavy armour', pointsPerModel: 3, exclusiveGroup: 'armour' }
const CD_HANDGUN: EquipmentOption = { id: 'handgun', name: 'Handgun', pointsPerModel: 3 }
const CD_PISTOL: EquipmentOption = { id: 'pistol', name: 'Pistol', pointsPerModel: 2 }
const CD_EXTRA_HAND_WEAPON: EquipmentOption = { id: 'add-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 }
const CD_TWO_HANDED: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapon', pointsPerModel: 2 }
const CD_FLAIL: EquipmentOption = { id: 'flail', name: 'Flail', pointsPerModel: 1 }
const CD_HALBERD: EquipmentOption = { id: 'halberd', name: 'Halberd', pointsPerModel: 2 }
const CD_SPEAR: EquipmentOption = { id: 'spears', name: 'Spear', pointsPerModel: 1 }
// * rows, Hobgoblin characters only.
const CD_BOW: EquipmentOption = { id: 'bows', name: 'Bow', pointsPerModel: 2 }
const CD_SHORT_BOW: EquipmentOption = { id: 'short-bow', name: 'Short bow', pointsPerModel: 1 }
const CD_JAVELIN: EquipmentOption = { id: 'javelin', name: 'Javelin', pointsPerModel: 1 }
const CD_SLING: EquipmentOption = { id: 'sling', name: 'Sling', pointsPerModel: 1 }

/** What a Chaos Dwarf or Bull Centaur character may buy (no * and no ** rows). */
const CD_CHARACTER_EQUIPMENT: EquipmentOption[] = [
  CD_SHIELD, CD_LIGHT_ARMOUR, CD_HEAVY_ARMOUR,
  CD_HANDGUN, CD_PISTOL,
  CD_EXTRA_HAND_WEAPON, CD_TWO_HANDED, CD_FLAIL, CD_HALBERD, CD_SPEAR,
]

/** A Hobgoblin character adds the * rows, which only his race may take. */
const HOBGOBLIN_CHARACTER_EQUIPMENT: EquipmentOption[] = [
  ...CD_CHARACTER_EQUIPMENT,
  CD_BOW, CD_SHORT_BOW, CD_JAVELIN, CD_SLING,
]

// Sorcerer level upgrades — Brujo 59 → Paladín Brujo (L2) 121 → Maestro de Brujos
// (L3) 219 → Gran Brujo (L4) 328. Deltas +62 / +160 / +269 (p.57).
//
// OLD-37 — each level has its OWN profile in the p.57 table (M in cm; 8cm → 3"):
//   Brujo              8 4 3 3 5 1 3 1  9   (the unit's base statLine)
//   Paladín Brujo      8 4 3 4 5 2 3 1  9
//   Maestro de Brujos  8 4 3 4 5 3 4 2  9
//   Gran Brujo         8 4 3 4 5 4 5 3 10
const CD_WIZARD_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Sorcerer Paladin)', pointsPerModel: 62, magicItemSlotsDelta: 1, statLine: chaosDwarf({ WS: 4, BS: 3, S: 4, T: 5, W: 2, I: 3, A: 1, Ld: 9 }) },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Master Sorcerer)', pointsPerModel: 160, magicItemSlotsDelta: 2, statLine: chaosDwarf({ WS: 4, BS: 3, S: 4, T: 5, W: 3, I: 4, A: 2, Ld: 9 }) },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Great Sorcerer)', pointsPerModel: 269, magicItemSlotsDelta: 3, statLine: chaosDwarf({ WS: 4, BS: 3, S: 4, T: 5, W: 4, I: 5, A: 3, Ld: 10 }) },
]

// --- Character mounts. Chaos Dwarf Lords/Heroes/Sorcerers are too heavy for
//     ordinary monsters: the book lets them ride only the Great Taurus or Lammasu
//     (army list pp.56-57). Statlines & special rules are reused verbatim from the
//     standalone bestiary entries (cd-great-taurus / cd-lammasu, below), which are
//     dual-use — they remain selectable as army monsters too. Hobgoblin characters
//     (Gorduz) may ride a Giant Wolf, the same mount as the Wolf Riders (M22→9").
const GREAT_TAURUS_MOUNT: MountOption = {
  id: 'mount-great-taurus', name: 'Great Taurus', nameEs: 'Gran Tauro',
  points: 225, statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 5, I: 7, A: 4, Ld: 8 },
  specialRules: ['Flying', 'Terror', 'Burning Hide — 4+ armour save', 'Fire Breath — teardrop template, S3 hits on a 4+', 'Large target'],
}
const LAMMASU_MOUNT: MountOption = {
  id: 'mount-lammasu', name: 'Lammasu', nameEs: 'Lammasu',
  points: 200, statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 7, W: 5, I: 6, A: 3, Ld: 8 },
  specialRules: ['Flying', 'Terror', 'Magical Breath — dispels spells on 4+; magic weapons at -1 to hit it and its rider', 'Large target'],
}
const GIANT_WOLF_MOUNT: MountOption = {
  id: 'mount-giant-wolf', name: 'Giant Wolf', nameEs: 'Lobo Gigante',
  // Profile p.57.
  points: 4, statLine: { M: 9, WS: 4, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 3 },
}

/** Mounts available to Chaos Dwarf characters (Great Taurus or Lammasu). */
const CD_MONSTER_MOUNTS: MountOption[] = [LAMMASU_MOUNT, GREAT_TAURUS_MOUNT]

// Champions, printed p.57: "Cualquier unidad puede incluir a un Paladín (o Jefe Goblinoide) armado
// y equipado de la misma forma que el resto de la unidad. Consulta la Lista de Equipo para los
// detalles acerca del valor en puntos", with one magic item each. So each buys, at the p.55
// prices, the kit of the units he may lead. The blunderbuss has no price in that list.
interface Champion {
  unit: UnitProfile
  /** The regiments he may lead: he needs one of them, and each takes one of him. */
  leads: string[]
}
const champion = (
  leads: string[],
  unit: Pick<UnitProfile, 'id' | 'name' | 'nameEs' | 'pointsPerModel' | 'statLine' | 'options' | 'mounts'>,
  rules: string[] = [],
): Champion => ({
  leads,
  unit: {
    ...unit,
    role: 'character',
    isCharacter: true,
    characterRank: 'champion',
    // p.56: the General is "un Comandante Militar Enano del Caos o un Gran Brujo".
    canBeGeneral: false,
    specialRules: ['Leads a regiment; armed and equipped as the rest of the unit', 'One magic item', ...rules],
  },
})
const HOBGOBLIN_REGIMENTS = ['cd-hobgoblins', 'cd-sneaky-gitz', 'cd-hobgoblin-archers', 'cd-wolf-riders']
const CHAMPIONS: Champion[] = [
  champion(['cd-warriors', 'cd-blunderbusses'], {
    id: 'cd-champion', name: 'Chaos Dwarf Champion', nameEs: 'Paladín Enano del Caos', pointsPerModel: 48,
    statLine: chaosDwarf({ WS: 5, BS: 4, S: 4, I: 3, A: 2 }),
    options: [CD_SHIELD, CD_HEAVY_ARMOUR, CD_TWO_HANDED],
  }, CD_BESTIARY_RULES),
  champion(['cd-bull-centaurs'], {
    id: 'cd-bull-centaur-champion', name: 'Bull Centaur Champion', nameEs: 'Paladín Centauro Enano del Caos', pointsPerModel: 106,
    statLine: bullCentaur({ WS: 5, BS: 4, S: 5, I: 4, A: 3 }),
    options: [CD_SHIELD, CD_LIGHT_ARMOUR, CD_TWO_HANDED],
  }),
  champion(HOBGOBLIN_REGIMENTS, {
    id: 'cd-hobgoblin-champion', name: 'Hobgoblin Boss', nameEs: 'Jefe Hobgoblin', pointsPerModel: 27,
    statLine: hobgoblin({ WS: 4, BS: 4, S: 4, I: 3, A: 2 }),
    options: [CD_SHIELD, CD_LIGHT_ARMOUR, CD_EXTRA_HAND_WEAPON, CD_BOW, CD_SHORT_BOW],
    // With the Wolf Riders, at the +4 p.57 prints for the Hobgoblin Heroes' wolves.
    mounts: [GIANT_WOLF_MOUNT],
  }, ['Animosity']),
  champion(['cd-orcs'], {
    id: 'cd-orc-champion', name: 'Orc Boss', nameEs: 'Jefe Orco', pointsPerModel: 33,
    statLine: hobgoblin({ WS: 4, BS: 4, S: 4, T: 4, I: 3, A: 2, Ld: 7 }),
    options: [CD_SHIELD, CD_LIGHT_ARMOUR, CD_EXTRA_HAND_WEAPON, CD_TWO_HANDED, CD_HALBERD, CD_SPEAR, CD_BOW],
  }),
  // Bestiary, "Líderes Orcos Negros": they may lead ordinary Orcs or Goblins, never Hobgoblins.
  champion(['cd-black-orcs', 'cd-orcs', 'cd-goblins'], {
    id: 'cd-black-orc-champion', name: 'Black Orc Boss', nameEs: 'Jefe Orco Negro', pointsPerModel: 42,
    statLine: hobgoblin({ WS: 5, BS: 4, S: 5, T: 4, I: 3, A: 2, Ld: 8 }),
    options: [CD_SHIELD, CD_LIGHT_ARMOUR, CD_EXTRA_HAND_WEAPON, CD_TWO_HANDED, CD_HALBERD, CD_SPEAR, CD_BOW, CD_SHORT_BOW],
  }),
  champion(['cd-goblins'], {
    id: 'cd-goblin-champion', name: 'Goblin Boss', nameEs: 'Jefe Goblin', pointsPerModel: 15,
    statLine: hobgoblin({ WS: 3, BS: 4, S: 4, I: 3, A: 2, Ld: 5 }),
    options: [CD_SHIELD, CD_LIGHT_ARMOUR, CD_TWO_HANDED, CD_HALBERD, CD_SPEAR, CD_SHORT_BOW],
  }),
]

const units: UnitProfile[] = [
  // ===== Characters (0-50%) =====
  {
    id: 'cd-general',
    name: 'Chaos Dwarf General',
    nameEs: 'General Enano del Caos',
    role: 'character',
    pointsPerModel: 160,
    statLine: chaosDwarf({ WS: 7, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    options: CD_CHARACTER_EQUIPMENT,
    mounts: CD_MONSTER_MOUNTS,
    specialRules: ['Commander', 'Up to 3 magic items', 'May ride a Lammasu (+200) or Great Taurus (+225)', ...CD_BESTIARY_RULES],
  },
  {
    id: 'cd-sorcerer',
    name: 'Chaos Dwarf Sorcerer',
    nameEs: 'Brujo Enano del Caos',
    role: 'character',
    pointsPerModel: 59,
    statLine: chaosDwarf({ WS: 4, BS: 3, S: 3, T: 5, W: 1, I: 3, A: 1, Ld: 9 }),
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['chaosDwarf'],
    canBeGeneral: true,
    options: [...CD_WIZARD_LEVELS, ...CD_CHARACTER_EQUIPMENT],
    mounts: CD_MONSTER_MOUNTS,
    specialRules: ['Wizard', CD_SORCERER_RULE, 'May ride a Lammasu (+200) or Great Taurus (+225)', ...CD_BESTIARY_RULES],
  },
  {
    id: 'cd-battle-standard',
    name: 'Battle Standard Bearer',
    nameEs: 'Estandarte de Batalla',
    role: 'character',
    pointsPerModel: 98,
    statLine: chaosDwarf({ WS: 5, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 9 }),
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    options: CD_CHARACTER_EQUIPMENT,
    max: 1, // book p.56 "0-1 ESTANDARTE DE BATALLA"
    specialRules: ['0-1', 'Army Battle Standard', 'May carry one magic standard', ...CD_BESTIARY_RULES],
  },
  {
    id: 'cd-hero',
    name: 'Chaos Dwarf Hero',
    nameEs: 'Héroe Enano del Caos',
    role: 'character',
    pointsPerModel: 104,
    statLine: chaosDwarf({ WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    options: CD_CHARACTER_EQUIPMENT,
    mounts: CD_MONSTER_MOUNTS,
    specialRules: ['Up to 2 magic items', 'May ride a Lammasu (+200) or Great Taurus (+225)', ...CD_BESTIARY_RULES],
  },
  {
    id: 'cd-bull-centaur-commander',
    name: 'Bull Centaur Commander',
    nameEs: 'Comandante Centauro Enano del Caos',
    role: 'character',
    pointsPerModel: 368,
    statLine: bullCentaur({ WS: 7, BS: 6, S: 5, T: 5, W: 4, I: 6, A: 5, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: false,
    max: 1,
    options: CD_CHARACTER_EQUIPMENT,
    specialRules: ['0-1 choice', 'Up to 3 magic items', 'Cannot be the army General'],
  },
  {
    id: 'cd-bull-centaur-hero',
    name: 'Bull Centaur Hero',
    nameEs: 'Héroe Centauro Enano del Caos',
    role: 'character',
    pointsPerModel: 232,
    statLine: bullCentaur({ WS: 6, BS: 5, S: 5, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    options: CD_CHARACTER_EQUIPMENT,
    specialRules: ['Up to 2 magic items'],
  },
  {
    id: 'cd-hobgoblin-hero',
    name: 'Hobgoblin Hero',
    nameEs: 'Gran Jefe Hobgoblin',
    role: 'character',
    pointsPerModel: 59,
    statLine: hobgoblin({ WS: 5, BS: 5, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 7 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    options: HOBGOBLIN_CHARACTER_EQUIPMENT,
    // p.57: "Cualquier Gran Jefe Hobgoblin debe tener como montura a un Lobo Gigante (+4 puntos)."
    mounts: [GIANT_WOLF_MOUNT],
    mountRequired: true,
    specialRules: ['Up to 2 magic items', 'Animosity'],
  },

  ...CHAMPIONS.map((c) => c.unit),

  // ===== Special characters (0-1 each) =====
  {
    id: 'cd-zhatan',
    name: 'Zhatan the Black, Lord of the Tower of Zharr',
    nameEs: 'Zhatan el Negro, Señor de la Torre de Zharr',
    role: 'character',
    pointsPerModel: 172,
    statLine: chaosDwarf({ WS: 8, BS: 6, S: 4, T: 5, W: 4, I: 6, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    // OLD-58 — printed p.63: "Zhatan es un Comandante, y normalmente podria
    // tener hasta tres objetos magicos. En cambio, a causa de su enorme
    // estatura... y el poder de su maestro Gorth, puede tener hasta cuatro
    // objetos magicos." The chart gives a lord three, so the entry overrides it.
    magicItemSlots: 4,
    canBeGeneral: true,
    max: 1,
    mounts: CD_MONSTER_MOUNTS,
    specialRules: [
      'Special character',
      'Hatred (all enemies)',
      // p.63: "Zhatan esta equipado con Armadura Pesada y un Martillo de
      // Guerra." No shield, and the hammer is an ordinary war hammer, not a
      // magic item: heavy armour alone is the 5+ save.
      'Heavy armour & war hammer (5+ save)',
      'May ride a Lammasu (+200) or Great Taurus (+225)',
      'Up to 4 magic items',
      ...CD_BESTIARY_RULES,
    ],
  },
  {
    id: 'cd-astragoth',
    name: 'Astragoth, High Priest of Hashut',
    nameEs: 'Astragoth, Sumo Sacerdote de Hashut',
    role: 'character',
    pointsPerModel: 358,
    // OLD-59 — printed p.64 = PDF 66: "ASTRAGOTH 15 6 3 5 5 4 5 3 10".
    // M 15cm is 6" (he is the one Chaos Dwarf who does not move 8cm, because
    // the walking machine carries him). The entry used to read M 3" S 4 W 3
    // I 2; four columns were wrong, exactly the four the issue names.
    statLine: chaosDwarf({ M: 6, WS: 6, BS: 3, S: 5, T: 5, W: 4, I: 5, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard4',
    lores: ['chaosDwarf'],
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character',
      'Wizard Level 4 (Great Sorcerer)',
      'Walking Machine — 3+ armour save from the machine and his armour',
      'Mechanical Movement — charges 15cm and cannot march-double; pursues and flees the usual 5D6',
      'Deadly Attack — if all three attacks hit one target, he attacks it again with all of them',
      'Cannot ride a mount',
      'Up to 4 magic items',
      CD_SORCERER_RULE,
      CD_BESTIARY_RULES[2],
    ],
  },
  {
    id: 'cd-gorduz',
    name: 'Gorduz Backstabber, Hobgoblin Khan',
    nameEs: 'Gorduz el Traicionero, Caudillo Hobgoblin',
    role: 'character',
    pointsPerModel: 93,
    statLine: hobgoblin({ WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 5, A: 4, Ld: 8 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: false,
    max: 1,
    mounts: [GIANT_WOLF_MOUNT],
    specialRules: [
      'Special character (subordinate)',
      // OLD-60 — printed p.63: "Gorduz el Traicionero está equipado con una
      // Armadura Ligera, un Escudo y un Hacha." Light armour plus shield is
      // the 5+ of the p.54 save table.
      'Light armour, shield & axe (5+ save)',
      // OLD-62 — printed p.63: the roll is an unmodified save, and he gets it
      // "siempre que sufra su última herida", every time, not once.
      'Predestined — an unmodified save of 4+ each time he suffers his last wound',
      'May ride a Giant Wolf (+4)',
      'Up to 3 magic items',
    ],
  },

  // ===== Regiments (25%+) =====
  {
    id: 'cd-warriors',
    name: 'Chaos Dwarf Warriors',
    nameEs: 'Guerreros Enanos del Caos',
    role: 'regiment',
    pointsPerModel: 14,
    statLine: chaosDwarf(),
    minSize: 5,
    specialRules: ['Heavy armour & shield (5+, 4+ vs shooting)', 'Great weapons', 'May carry a magic standard', ...CD_BESTIARY_RULES],
  },
  {
    id: 'cd-blunderbusses',
    name: 'Chaos Dwarfs with Blunderbusses',
    nameEs: 'Enanos del Caos con Trabuco',
    role: 'regiment',
    pointsPerModel: 14,
    statLine: chaosDwarf(),
    minSize: 5,
    options: [SHIELD],
    specialRules: ['Heavy armour (5+)', 'Blunderbuss volley (fires across the whole front rank)', ...CD_BESTIARY_RULES],
  },
  {
    id: 'cd-bull-centaurs',
    name: 'Bull Centaurs',
    nameEs: 'Centauros Enanos del Caos',
    role: 'regiment',
    pointsPerModel: 41,
    statLine: bullCentaur(),
    minSize: 5,
    specialRules: ['Light armour & shield (5+)', 'Great weapons', 'May carry a magic standard'],
  },
  {
    id: 'cd-hobgoblins',
    name: 'Hobgoblin Warriors',
    nameEs: 'Guerreros Hobgoblin',
    role: 'regiment',
    pointsPerModel: 5,
    statLine: hobgoblin(),
    minSize: 5,
    options: [LIGHT_ARMOUR_1],
    specialRules: ['Hand weapon & shield (6+)', ...HOBGOBLIN_RULES, BLACK_ORC_OFFICERS],
  },
  {
    id: 'cd-sneaky-gitz',
    name: 'Hobgoblin Sneaky Gitz',
    nameEs: 'Hobgoblins Escurridizos',
    role: 'regiment',
    pointsPerModel: 6,
    statLine: hobgoblin(),
    minSize: 5,
    specialRules: [
      'Poisoned Daggers — -1 to the enemy armour save',
      'Sneaky Gitz Attacks — two attacks, from the extra dagger',
      'Envelop the Flank — any number of models, and the enemy can never envelop them',
      'Sneaky Git Boss — two daggers, or hand weapon and shield',
      ...HOBGOBLIN_RULES,
    ],
  },
  {
    id: 'cd-hobgoblin-archers',
    name: 'Hobgoblin Archers',
    nameEs: 'Arqueros Hobgoblin',
    role: 'regiment',
    pointsPerModel: 5.5,
    statLine: hobgoblin(),
    minSize: 5,
    options: [LIGHT_ARMOUR_1, SHIELD_HALF],
    specialRules: ['Hand weapon & bow', ...HOBGOBLIN_RULES, BLACK_ORC_OFFICERS],
  },
  {
    id: 'cd-wolf-riders',
    name: 'Hobgoblin Wolf Riders',
    nameEs: 'Jinetes de Lobo Hobgoblin',
    role: 'regiment',
    pointsPerModel: 14,
    statLine: hobgoblin(),
    mount: { name: 'Giant Wolf', nameEs: 'Lobo Gigante', statLine: GIANT_WOLF_MOUNT.statLine! },
    minSize: 5,
    options: [LIGHT_ARMOUR_2, SHORTBOW_1],
    specialRules: ['Hand weapon & shield (5+)', 'Fast cavalry (skirmish)', ...HOBGOBLIN_RULES, BLACK_ORC_OFFICERS],
  },
  {
    id: 'cd-black-orcs',
    name: 'Black Orcs',
    nameEs: 'Orcos Negros',
    role: 'regiment',
    pointsPerModel: 9,
    statLine: hobgoblin({ WS: 4, S: 4, T: 4, Ld: 8 }),
    minSize: 5,
    max: 1,
    options: [SHIELD, TWO_HAND_2, HALBERD_2, SPEARS_1, ADD_HAND_WEAPON],
    specialRules: [
      '0-1 choice',
      // OLD-61 — printed p.60: "EQUIPO: Los Orcos Negros están equipados con
      // armaduras ligeras y armas de mano. TIRADA DE SALVACIÓN: 6+." The shield
      // is the +1 option already in `options`; the tag used to fold it into the
      // base kit, and read 6+ while claiming a kit the p.54 save table puts at 5+.
      'Light armour & hand weapons (6+)',
      'Black Orc Animosity — never tested, and never a target of it',
      'Black Orc Leaders — may command Orc or Goblin units, never Hobgoblins',
      'Black Orc Panic — fleeing greenskins never panic them',
    ],
  },
  {
    id: 'cd-orcs',
    name: 'Orcs',
    nameEs: 'Orcos',
    role: 'regiment',
    pointsPerModel: 5.5,
    // OLD-54 — book printed p.60 (and the bestiary row on p.13) both read
    // ORCO 10 3 3 3 4 1 2 1 7, so Strength is 3. The entry used to carry S 4.
    statLine: hobgoblin({ WS: 3, S: 3, T: 4, Ld: 7 }),
    minSize: 5,
    options: [LIGHT_ARMOUR_2, SHIELD, TWO_HAND_2, HALBERD_2, SPEARS_1, ADD_HAND_WEAPON, BOWS_2],
    specialRules: [
      'Hand weapon',
      'Orc Animosity — with Hobgoblins in the army they pass automatically',
      'Orc Panic — fleeing Goblins never panic them',
    ],
  },
  {
    id: 'cd-goblins',
    name: 'Goblins',
    nameEs: 'Goblins',
    role: 'regiment',
    pointsPerModel: 2.5,
    statLine: hobgoblin({ WS: 2, S: 3, T: 3, Ld: 5 }),
    minSize: 5,
    options: [SHIELD_HALF, LIGHT_ARMOUR_1, TWO_HAND_1, HALBERD_1, SPEARS_HALF, SHORTBOW_HALF],
    specialRules: [
      'Hand weapon',
      'Goblin Fear of Elves — unless they outnumber them two to one',
      'Goblin Animosity — with Hobgoblins in the army they pass automatically',
    ],
  },

  // ===== War machines (0-25%) =====
  //
  // OLD-55 — every machine in the book's MAQUINAS DE GUERRA list (printed p.61
  // = PDF 63) prints TWO profile rows: the machine's own, then its crew's. The
  // data only carried the crew, so the machine row is added here as a
  // display-only `profiles` block, the same shape the chariots and the High Elf
  // bolt thrower (OLD-36) use.
  //
  // All three machine rows read the same under the M HA HP F R H I A L columns:
  //   LANZAVIROTES / LANZACOHETES / CAÑON   -  -  -  -  7  3  -  -  -
  // Checked at 300 dpi against the crew row printed right below each one: the 7
  // sits under R and the 3 under H, with the F column a dash. So the machine has
  // Toughness 7 and 3 Wounds and no Strength of its own, which is what the
  // weapon tables underneath give (Bolt Thrower S5-1 per rank, Death Rocket S5,
  // Earthshaker S7).
  {
    id: 'cd-bolt-thrower',
    name: 'Hobgoblin Bolt Thrower',
    nameEs: 'Lanzavirotes Hobgoblin',
    role: 'warmachine',
    pointsPerModel: 42,
    statLine: hobgoblin(),
    profiles: [
      { name: 'Bolt Thrower (machine)', nameEs: 'Lanzavirotes (máquina)', statLine: { T: 7, W: 3 } },
    ],
    specialRules: ['War machine', 'Bolt thrower — 48", S5 (-1 per rank passed), D4 wounds', '2 Hobgoblin crew'],
  },
  {
    id: 'cd-death-rocket',
    name: 'Death Rocket',
    nameEs: 'Lanzacohetes de Muerte',
    role: 'warmachine',
    pointsPerModel: 75,
    statLine: chaosDwarf(),
    profiles: [
      { name: 'Death Rocket (machine)', nameEs: 'Lanzacohetes (máquina)', statLine: { T: 7, W: 3 } },
    ],
    specialRules: ['War machine', 'Death Rocket — 48", S5, D3 wounds, save -2', 'Unreliable (misfire table)', '2 Chaos Dwarf crew'],
  },
  {
    id: 'cd-earthshaker',
    name: 'Earthshaker Cannon',
    nameEs: 'Cañón Estremecedor',
    role: 'warmachine',
    pointsPerModel: 140,
    statLine: chaosDwarf(),
    profiles: [
      { name: 'Earthshaker Cannon (machine)', nameEs: 'Cañón Estremecedor (máquina)', statLine: { T: 7, W: 3 } },
    ],
    specialRules: ['War machine', 'Earthshaker shell — 12-48", S7, D3 wounds, save -4', 'Shockwave disorders survivors', '3 Chaos Dwarf crew'],
  },

  // ===== Monsters (0-25%) =====
  {
    id: 'cd-great-taurus',
    name: 'Great Taurus',
    nameEs: 'Gran Tauro',
    role: 'monster',
    pointsPerModel: 225,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 5, I: 7, A: 4, Ld: 8 },
    specialRules: ['Flying', 'Terror', 'Burning Hide — 4+ armour save', 'Fire Breath — teardrop template, S3 hits on a 4+', 'Large target'],
  },
  {
    id: 'cd-lammasu',
    name: 'Lammasu',
    nameEs: 'Lammasu',
    role: 'monster',
    pointsPerModel: 200,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 7, W: 5, I: 6, A: 3, Ld: 8 },
    specialRules: ['Flying', 'Terror', 'Magical Breath — dispels spells on 4+; magic weapons at -1 to hit it and its rider', 'Large target'],
  },
  {
    id: 'cd-hydra',
    name: 'Hydra',
    nameEs: 'Hidra',
    role: 'monster',
    pointsPerModel: 225,
    statLine: { M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 },
    specialRules: ['Large target'],
  },
  {
    id: 'cd-manticore',
    name: 'Manticore',
    nameEs: 'Mantícora',
    role: 'monster',
    pointsPerModel: 200,
    // Profile p.62.
    statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'cd-chimera',
    name: 'Chimera',
    nameEs: 'Quimera',
    role: 'monster',
    pointsPerModel: 250,
    // Profile p.62.
    statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'cd-griffon',
    name: 'Griffon',
    nameEs: 'Grifo',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'cd-hippogriff',
    name: 'Hippogriff',
    nameEs: 'Hipogrifo',
    role: 'monster',
    pointsPerModel: 145,
    statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'cd-winged-serpent',
    name: 'Winged Serpent',
    nameEs: 'Serpiente Alada',
    role: 'monster',
    pointsPerModel: 180,
    // Profile p.62.
    statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'cd-basilisk',
    name: 'Basilisk',
    nameEs: 'Basilisco',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    specialRules: ['Large target'],
  },
  {
    id: 'cd-giant-spider',
    name: 'Giant Spider',
    nameEs: 'Araña Gigantesca',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: ['Large target'],
  },
  {
    id: 'cd-giant-scorpion',
    name: 'Giant Scorpion',
    nameEs: 'Escorpión Gigante',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: ['Large target'],
  },
  {
    id: 'cd-dragon',
    name: 'Dragon',
    nameEs: 'Dragón',
    role: 'monster',
    pointsPerModel: 450,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
    specialRules: ['Flying', 'Terror', 'Large target'],
  },
  {
    id: 'cd-great-dragon',
    name: 'Great Dragon',
    nameEs: 'Gran Dragón',
    role: 'monster',
    pointsPerModel: 600,
    // Profile p.62.
    statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 },
    specialRules: ['Flying', 'Terror', 'Large target'],
  },
  {
    id: 'cd-emperor-dragon',
    name: 'Emperor Dragon',
    nameEs: 'Dragón Emperador',
    role: 'monster',
    pointsPerModel: 750,
    // Profile p.62.
    statLine: { M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 },
    specialRules: ['Flying', 'Terror', 'Large target'],
  },
]

export const CHAOS_DWARFS: Army = {
  id: 'chaos-dwarfs',
  name: 'Chaos Dwarfs',
  nameEs: 'Enanos del Caos',
  composition: STANDARD_5E_COMPOSITION,
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    ratioCaps: CHAMPIONS.map(({ unit, leads }) => ({
      unitId: unit.id, perUnit: { ids: leads }, labelEn: unit.name, labelEs: unit.nameEs ?? unit.name,
    })),
    dependencies: [
      ...CHAMPIONS.map(({ unit, leads }) => ({
        unitId: unit.id, requiresAnyOf: leads, labelEn: unit.name, labelEs: unit.nameEs ?? unit.name,
      })),
      // p.57: "Los Grandes Jefes Hobgoblins sólo pueden incluirse si en el ejército hay al menos un regimiento de Hobgoblins".
      {
        unitId: 'cd-hobgoblin-hero', requiresAnyOf: HOBGOBLIN_REGIMENTS,
        labelEn: 'Hobgoblin Hero', labelEs: 'Gran Jefe Hobgoblin', requiresLabelEn: 'a Hobgoblin regiment', requiresLabelEs: 'un regimiento de Hobgoblins',
      },
    ],
  },
}
