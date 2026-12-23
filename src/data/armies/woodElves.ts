import type { Army, EquipmentOption, MountOption, ProfileBlock, StatLine, UnitProfile } from '../types'
import { STANDARD_5E_COMPOSITION } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// Wood Elves — data transcribed from the official Wood Elves army list
// (1996, por Nigel Stillman), the 5th-edition army book.
// Points, profiles, equipment costs and 0-1 limits are taken directly from the
// book's army list ("Lista de Ejército", pp. 60-80) and the attribute profiles
// printed alongside each entry.
//
// NOTE: the book gives Movement in centimetres; values here are converted to
// the inches used elsewhere in the app (5cm→2", 8→3, 10→4, 12→5, 15→6, 18→7,
// 20→8, 22→9). Stat columns in the book are
// M / HA(WS) / HP(BS) / F(S) / R(T) / H(W) / I / A / L(Ld).

const elf = (over: Partial<StatLine> = {}): StatLine => ({
  M: 5, WS: 4, BS: 4, S: 3, T: 3, W: 1, I: 6, A: 1, Ld: 8, ...over,
})

// --- Army-specific equipment options (per-model costs, from the Lista de Equipo
//     p.62 and the per-unit option lines pp.66-67). Same `id` = mutually exclusive
//     slot reused across units at the unit's own price (cf. Dark Elves). ---
//
// Lista de Equipo (p.62): Espada/Hacha/Maza/arma de mano = sin coste;
// Lanza de Caballería 2, Arco Largo 3, Lanza 1, Jabalina 1; Escudo 1,
// Armadura Ligera 2, Barda para Caballo 4.
const SHIELD_1: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 1 }
const SHIELD_2: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 2 }
const LIGHT_ARMOUR_2: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 }
const LIGHT_ARMOUR_4: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 4 }
const LONGBOW_3: EquipmentOption = { id: 'longbow', name: 'Longbows', pointsPerModel: 3 }
const LONGBOW_6: EquipmentOption = { id: 'longbow', name: 'Longbows', pointsPerModel: 6 }
const SPEAR_1: EquipmentOption = { id: 'spear', name: 'Spears', pointsPerModel: 1 }
const SPEAR_2: EquipmentOption = { id: 'spear', name: 'Spears', pointsPerModel: 2 }
const CAV_LANCE_4: EquipmentOption = { id: 'cav-lance', name: 'Cavalry lances', pointsPerModel: 4 }
const JAVELIN_1: EquipmentOption = { id: 'javelin', name: 'Javelins', pointsPerModel: 1 }
const BARDING_8: EquipmentOption = { id: 'barding', name: 'Barding (steeds)', pointsPerModel: 8 }

// Mago level upgrades — Mago 59 → Paladín Mago (L2) 121 → Maestro de Magos (L3)
// 219 → Gran Mago (L4) 328 (p.65). Deltas +62 / +160 / +269.
//
// OLD-41 — the army list (printed p.65 = PDF 67) prints a profile per level, in
// centimetres (12cm → 5"):
//   Mago              12 4 4 3 4 1 7 1 8   (the unit's base statLine)
//   Paladín Mago      12 4 4 4 4 2 7 1 8
//   Maestro de Magos  12 4 4 4 4 2 7 1 8
//   Gran Mago         12 4 4 4 4 4 9 3 9
//
// The Maestro's row being IDENTICAL to the Paladín Mago's is not a typo here —
// it is what the page prints, verified at 400 dpi. The bestiary (printed p.42 =
// PDF 44) prints 12 4 4 4 4 3 8 2 8 for that one row instead, and the other
// three rows agree between the two pages. The book contradicts itself, and the
// owner ruled for the army list (OLD-41). So L3 deliberately grants no profile
// change over L2, only points and an extra magic-item slot.
//
// Do NOT "repair" this into a rising 1/2/3/4 progression to match High Elves
// and Dark Elves: that is the bestiary's reading, which was considered and
// rejected. This ruling covers Wood Elves ONLY — bestiary-vs-list conflicts are
// settled case by case, never by precedent (see source/OFFSETS.md).
const WE_WIZARD_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Mage Paladin)', pointsPerModel: 62, magicItemSlotsDelta: 1, statLine: elf({ S: 4, T: 4, W: 2, I: 7 }) },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Master of Mages)', pointsPerModel: 160, magicItemSlotsDelta: 2, statLine: elf({ S: 4, T: 4, W: 2, I: 7 }) },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Great Mage)', pointsPerModel: 269, magicItemSlotsDelta: 3, statLine: elf({ S: 4, T: 4, W: 4, I: 9, A: 3, Ld: 9 }) },
]

// --- Character mounts. The character rule line reads "May ride an Elven Steed
//     (+3), a War Hawk (+20), a monster, or a War Chariot as third crew (+76)"
//     (p.63). The Elven Steed uses the generic bestiary profile; the War Hawk is
//     the Jinetes de Halcón mount (6+ save, Flying); the "monster" options reuse
//     the bestiary statlines defined in the units list below. The War Chariot is
//     joined as a third crew member, not a ridden mount, so it stays as rule text. ---
const ELVEN_STEED_MOUNT: MountOption = {
  id: 'mount-elven-steed', name: 'Elven Steed', nameEs: 'Corcel Élfico',
  points: 3, statLine: { M: 9, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 4, A: 1, Ld: 5 },
}
const WAR_HAWK_MOUNT: MountOption = {
  id: 'mount-war-hawk', name: 'War Hawk', nameEs: 'Halcón de Guerra',
  // Every profile in the book but p.67's (W4 I2 A4) prints 5 4 - 3 3 1 5 1 7; p.67 is a misprint (owner ruling, 2026-12-22).
  points: 20, statLine: { M: 2, WS: 4, BS: 0, S: 3, T: 3, W: 1, I: 5, A: 1, Ld: 7 },
  specialRules: ['Flying'],
}
const GIANT_EAGLE_MOUNT: MountOption = {
  id: 'mount-giant-eagle', name: 'Giant Eagle', nameEs: 'Águila Gigante',
  points: 75, statLine: { M: 2, WS: 7, BS: 0, S: 5, T: 4, W: 3, I: 5, A: 2, Ld: 8 },
  specialRules: ['Flying'],
}
// Elfos Silvanos p.71 (OLD-71): "Mastín de Caza 12 4 - 4 3 1 3 1 3". The book's
// "-" BS is left blank, as on a chariot chassis. Shown while Orion buys hounds.
const HUNTING_HOUND_PROFILE: ProfileBlock = {
  name: 'Hunting Hound', nameEs: 'Mastín de Caza',
  statLine: { M: 5, WS: 4, S: 4, T: 3, W: 1, I: 3, A: 1, Ld: 3 },
}
const UNICORN_MOUNT: MountOption = {
  id: 'mount-unicorn', name: 'Unicorn', nameEs: 'Unicornio',
  points: 90, statLine: { M: 9, WS: 5, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 9 },
  specialRules: ['Magic resistance'],
}
const PEGASUS_MOUNT: MountOption = {
  id: 'mount-pegasus', name: 'Pegasus', nameEs: 'Pegaso',
  // Profile p.69.
  points: 50, statLine: { M: 8, WS: 3, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 5 },
  specialRules: ['Flying'],
}
const GRIFFON_MOUNT: MountOption = {
  id: 'mount-griffon', name: 'Griffon', nameEs: 'Grifo',
  points: 150, statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
  specialRules: ['Flying', 'Large target'],
}
const HIPPOGRIFF_MOUNT: MountOption = {
  id: 'mount-hippogriff', name: 'Hippogriff', nameEs: 'Hipogrifo',
  points: 145, statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
  specialRules: ['Flying', 'Large target'],
}
const FOREST_DRAGON_MOUNT: MountOption = {
  id: 'mount-forest-dragon', name: 'Forest Dragon', nameEs: 'Dragón Forestal',
  points: 450, statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
  specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
}
const DRAGON_MOUNT: MountOption = {
  id: 'mount-dragon', name: 'Dragon', nameEs: 'Dragón',
  points: 450, statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
  specialRules: ['Flying', 'Terror', 'Large target'],
}
const GREAT_DRAGON_MOUNT: MountOption = {
  id: 'mount-great-dragon', name: 'Great Dragon', nameEs: 'Gran Dragón',
  // Profile p.69.
  points: 600, statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 },
  specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
}
const EMPEROR_DRAGON_MOUNT: MountOption = {
  id: 'mount-emperor-dragon', name: 'Emperor Dragon', nameEs: 'Dragón Emperador',
  // Profile p.69.
  points: 750, statLine: { M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 },
  specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
}

// The War Chariot (p.66). The barding is all or none, at +4 per steed: a chariot that
// also buys the extra pair should pay 16, but an option's price cannot depend on another.
const SCYTHED_WHEELS: EquipmentOption = { id: 'scythed-wheels', name: 'Scythed wheels', pointsPerModel: 20, flat: true }
const EXTRA_STEEDS: EquipmentOption = { id: 'extra-steeds', name: 'Extra 2 Elven Steeds', pointsPerModel: 6, flat: true }
const CHARIOT_BARDING: EquipmentOption = { id: 'chariot-barding', name: 'Barding (both Elven Steeds)', pointsPerModel: 8, flat: true }
const THIRD_CREWMAN: EquipmentOption = { id: 'third-crewman', name: 'Third crewman (light armour)', pointsPerModel: 13, flat: true }
const WAR_CHARIOT_PROFILES: ProfileBlock[] = [
  // OLD-38 — 1996 Elfos Silvanos printed p.66 = PDF 68 (and again p.81 =
  // PDF 83): "Carruaje de Guerra - - - - 7 3 - - -" — only R(T) and H(W)
  // are printed; F(S), I, A and L are all dashes. No Strength or
  // Initiative for this chassis — do not pattern-match to the S7/I1
  // chassis used by other armies' chariots.
  { name: 'Chariot', nameEs: 'Carro', statLine: { T: 7, W: 3 } },
  {
    name: 'Crew (Wood Elf)', nameEs: 'Tripulación (Elfo Silvano)',
    statLine: elf(), specialRules: ['Light armour (6+ save)'],
  },
  {
    name: '2 Elven Steeds', nameEs: '2 Corceles Élficos',
    statLine: ELVEN_STEED_MOUNT.statLine!,
  },
]
/** p.66: a character rides as the third crewman, and the chariot costs him its full 76. */
const WAR_CHARIOT_MOUNT: MountOption = {
  id: 'mount-war-chariot', name: 'War Chariot', nameEs: 'Carruaje de Guerra',
  points: 76, profiles: WAR_CHARIOT_PROFILES,
  options: [
    { ...SCYTHED_WHEELS, id: 'mount-war-chariot-scythes' },
    { ...EXTRA_STEEDS, id: 'mount-war-chariot-extra-steeds' },
    { ...CHARIOT_BARDING, id: 'mount-war-chariot-barding' },
  ],
}

/** Mount list for Wood Elf characters ("an Elven Steed, a War Hawk, a monster" or a War Chariot, pp.63-65). */
const WE_MOUNTS: MountOption[] = [
  ELVEN_STEED_MOUNT, WAR_HAWK_MOUNT, WAR_CHARIOT_MOUNT, GIANT_EAGLE_MOUNT, UNICORN_MOUNT, PEGASUS_MOUNT,
  GRIFFON_MOUNT, HIPPOGRIFF_MOUNT, FOREST_DRAGON_MOUNT, DRAGON_MOUNT, GREAT_DRAGON_MOUNT,
  EMPEROR_DRAGON_MOUNT,
]

// --- Fixed (non-selectable) mounts for special characters who always ride one.
//     Display-only: the cost is already baked into the model's points. ---
const GWANDOR_PROFILE: ProfileBlock = {
  name: 'Gwandor the Black (Giant Eagle)', nameEs: 'Gwandor el Negro (Águila Gigante)',
  statLine: GIANT_EAGLE_MOUNT.statLine!, specialRules: GIANT_EAGLE_MOUNT.specialRules,
}
const LOTHLANN_STEED_PROFILE: ProfileBlock = {
  name: 'Elven Steed (with barding)', nameEs: 'Corcel Élfico (con barda)',
  statLine: ELVEN_STEED_MOUNT.statLine!,
}

const units: UnitProfile[] = [
  // ===== Characters (0-50%) =====
  {
    id: 'we-general',
    name: 'Wood Elf General',
    nameEs: 'General Elfo Silvano',
    role: 'character',
    pointsPerModel: 160,
    statLine: elf({ WS: 7, BS: 7, S: 4, T: 4, W: 3, I: 9, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: WE_MOUNTS,
    specialRules: [
      'Sword',
      'Commander (up to 4 magic items)',
      'May ride an Elven Steed (+3), a War Hawk (+20), a monster, or a War Chariot as third crew (+76)',
    ],
  },
  {
    id: 'we-battle-standard',
    name: 'Battle Standard Bearer of Athel Loren',
    nameEs: 'Portaestandarte de Batalla de Athel Loren',
    role: 'character',
    pointsPerModel: 98,
    statLine: elf({ WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    mounts: WE_MOUNTS,
    specialRules: [
      '0-1 Army Battle Standard',
      'Sword & Battle Standard',
      'Paladin-type (one magic item, may be a magic standard)',
      'May ride an Elven Steed (+3), a War Hawk (+20), a monster, or a War Chariot as third crew (+76)',
    ],
  },
  {
    id: 'we-hero',
    name: 'Wood Elf Hero',
    nameEs: 'Héroe Elfo Silvano',
    role: 'character',
    pointsPerModel: 104,
    statLine: elf({ WS: 6, BS: 6, S: 4, T: 4, W: 2, I: 8, A: 3, Ld: 9 }),
    isCharacter: true,
    characterRank: 'hero',
    mounts: WE_MOUNTS,
    specialRules: [
      'Sword',
      'Up to 2 magic items',
      'May ride an Elven Steed (+3), a War Hawk (+20), a monster, or a War Chariot as third crew (+76)',
    ],
  },
  {
    id: 'we-paladin',
    name: 'Paladin',
    nameEs: 'Paladín',
    role: 'character',
    pointsPerModel: 48,
    statLine: elf({ WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    // p.65: "Un regimiento siempre tiene un Paladín del mismo tipo que el resto de la unidad", so not the Wardancers or Dryads.
    leads: ['we-archers', 'we-glade-guard', 'we-wild-rider-knights', 'we-warhawk-riders', 'we-scouts', 'we-waywatchers', 'we-war-chariot'],
    takesRegimentKit: true,
    mounts: [
      { ...ELVEN_STEED_MOUNT, withRegiments: { ids: ['we-wild-rider-knights'] } },
      { ...WAR_HAWK_MOUNT, withRegiments: { ids: ['we-warhawk-riders'] } },
      { ...WAR_CHARIOT_MOUNT, withRegiments: { ids: ['we-war-chariot'] } },
    ],
    specialRules: ['Leads a regiment (same equipment as the unit)', 'One magic item'],
  },
  {
    id: 'we-paladin-wardancer',
    name: 'Wardancer Paladin',
    nameEs: 'Paladín Danzarín Guerrero',
    role: 'character',
    pointsPerModel: 60,
    statLine: elf({ WS: 6, BS: 6, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['we-wardancers'],
    takesRegimentKit: true,
    specialRules: ['Leads a Wardancer regiment', 'Two hand weapons', 'One magic item'],
  },
  {
    id: 'we-mage',
    name: 'Mage',
    nameEs: 'Mago',
    role: 'character',
    pointsPerModel: 59,
    statLine: elf({ WS: 4, BS: 4, S: 3, T: 4, W: 1, I: 7, A: 1, Ld: 8 }),
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['battle', 'high'],
    options: WE_WIZARD_LEVELS,
    mounts: WE_MOUNTS,
    specialRules: [
      'Wizard (Battle Magic / High Magic)',
      'Cannot cast if wearing armour',
      'May ride an Elven Steed (+3), a War Hawk (+20), a monster, or a War Chariot as third crew (+76)',
    ],
  },

  // ===== Special characters (0-1 each; fixed equipment & magic items) =====
  {
    id: 'we-orion',
    name: 'Orion, King of Loren',
    nameEs: 'Orión, Rey de Loren',
    role: 'character',
    pointsPerModel: 300,
    statLine: elf({ WS: 8, BS: 7, S: 5, T: 5, W: 5, I: 9, A: 5, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Elfos Silvanos p.70-71: the three items are mandatory; the hounds are
    // "+5 puntos por cada Mastín, tantos como se desee" (OLD-63).
    fixedMagicItems: [{ id: 'mi-spear-of-kurnous' }, { id: 'mi-horn-of-the-wild-hunt' }, { id: 'mi-cloak-of-isha' }],
    options: [{ id: 'hunting-hounds', name: 'Hunting Hounds', pointsPerModel: 5, counted: true, profiles: [HUNTING_HOUND_PROFILE] }],
    specialRules: [
      'Special character',
      'Incarnation of Kurnous — causes fear, immune to psychology',
      'Wild Charge (+2D6cm on a charge)',
      'Divine Aura (4+ ward vs magic)',
      'Spear of Kurnous (+50), Horn of the Wild Hunt (+50), Cloak of Isha (+50)',
      'May be accompanied by a Pack of Hunting Hounds (+5 each)',
    ],
  },
  {
    id: 'we-ariel',
    name: 'Ariel, Mage Queen of Loren',
    nameEs: 'Ariel, Reina Maga de Loren',
    role: 'character',
    pointsPerModel: 366,
    statLine: elf({ WS: 4, BS: 4, S: 4, T: 4, W: 4, I: 9, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard4',
    lores: ['battle', 'high'],
    max: 1,
    // Elfos Silvanos p.71-72 (OLD-63).
    fixedMagicItems: [
      { id: 'mi-staff-of-the-elm' },
      { id: 'mi-acorns-of-the-eternal-oak' },
      { id: 'mi-dart-of-death' },
      { id: 'mi-berry-wine' },
    ],
    specialRules: [
      'Special character',
      'Great Mage (Level 4, Battle & High Magic)',
      'Flying',
      'Divine Aura (4+ ward vs magic)',
      'Dodge (4+ vs shooting & close combat)',
      'Staff of Olmo (+50), Acorns of the Eternal Oak (+25), Deathvine/Venablo de Muerte (+25), Berry Wine (+25)',
    ],
  },
  {
    id: 'we-naieth',
    name: 'Naieth the Prophetess',
    nameEs: 'Naieth la Vidente',
    role: 'character',
    pointsPerModel: 59,
    statLine: elf({ WS: 4, BS: 4, S: 3, T: 4, W: 1, I: 7, A: 1, Ld: 8 }),
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['battle'],
    max: 1,
    // Elfos Silvanos p.74 (OLD-63).
    fixedMagicItems: [{ id: 'mi-staff-of-the-auguries' }],
    fixedExtras: [{ id: 'othu', name: 'Othu the Owl', nameEs: 'Othu el Búho', points: 15 }],
    specialRules: [
      'Special character (Mage)',
      'Othu the Owl (+15)',
      'Staff of the Augurs (+30) — one extra magic card per turn',
    ],
  },
  {
    id: 'we-thalandor',
    name: 'Thalandor (rides Gwandor the Black)',
    nameEs: 'Thalandor (monta a Gwandor el Negro)',
    role: 'character',
    pointsPerModel: 240,
    statLine: elf({ WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 9, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard3',
    lores: ['battle'],
    canBeGeneral: true,
    max: 1,
    profiles: [GWANDOR_PROFILE],
    // Elfos Silvanos p.75 (OLD-63).
    fixedMagicItems: [{ id: 'mi-magic-war-paint' }, { id: 'mi-talisman-of-qwarr' }, { id: 'mi-spear-of-daith' }],
    fixedExtras: [{ id: 'gwandor', name: 'Gwandor the Giant Eagle', nameEs: 'Gwandor el Águila Gigante', points: 95 }],
    specialRules: [
      'Special character',
      'Master of Mages (Level 3, Battle Magic)',
      'Sword & Spear; rides Gwandor (Giant Eagle)',
      'Magic War Paint (+5), Talisman of Qwarr (+15), Spear of Daith (+25), Gwandor the Giant Eagle (+95)',
    ],
  },
  {
    id: 'we-lothlann',
    name: 'Lothlann the Brave, Battle Standard Bearer',
    nameEs: 'Lothlann el Valiente, Portaestandarte de Batalla',
    role: 'character',
    pointsPerModel: 101,
    statLine: elf({ WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    canBeBSB: true,
    characterRank: 'champion',
    max: 1,
    profiles: [LOTHLANN_STEED_PROFILE],
    // Elfos Silvanos p.76 (OLD-63).
    fixedMagicItems: [{ id: 'mi-battle-banner-of-athel-loren' }],
    fixedExtras: [{ id: 'elven-steed', name: 'Barded Elven Steed', nameEs: 'Corcel Élfico con Barda', points: 7 }],
    specialRules: [
      'Special character (Battle Standard Bearer)',
      'Sword, Light armour & Shield',
      'Battle Standard of Athel Loren (+50)',
      'Elven Steed with barding (+7)',
    ],
  },
  {
    id: 'we-durthu',
    name: 'Durthu the Treeman',
    nameEs: 'Durthu el Hombre Árbol',
    // Elfos Silvanos p.76 and p.61 (OLD-68): "personaje independiente", paid from the
    // Characters allowance. The book gives him no magic items and no General's post,
    // so `isCharacter` stays off (no item picker, no General toggle).
    role: 'character',
    pointsPerModel: 360,
    statLine: { M: 6, WS: 8, BS: 3, S: 7, T: 7, W: 6, I: 3, A: 5, Ld: 9 },
    isCharacter: false,
    max: 1,
    specialRules: [
      'Special character (Treeman)',
      'Causes fear',
      'Swarm of Sprites (auto-hitting 1D6 S3 missile attacks, 30cm; also strikes his close-combat foe)',
      'Woody Skin (4+ unmodifiable save)',
      'Double damage from magical fire',
      'Hatred of Orcs, Goblins & Dwarfs',
      'No forest movement penalty',
    ],
  },
  {
    id: 'we-scarloc',
    name: 'Scarloc',
    nameEs: 'Scarloc',
    role: 'character',
    pointsPerModel: 54,
    statLine: elf({ WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['we-scouts'],
    max: 1,
    // Elfos Silvanos p.77 (OLD-63).
    fixedMagicItems: [{ id: 'mi-death-rain-arrow' }],
    specialRules: [
      'Special character — Paladin of a Scout unit',
      'Hand weapon, Light armour, Shield & Longbow (5+ save)',
      "Arrow of Death's Rain (+25) — fires 3D6 S4 arrows once per battle",
    ],
  },
  {
    id: 'we-wychwethyl',
    name: 'Wychwethyl the Savage',
    nameEs: 'Wychwethyl el Salvaje',
    role: 'character',
    pointsPerModel: 75,
    statLine: elf({ WS: 6, BS: 6, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['we-wardancers'],
    max: 1,
    // Elfos Silvanos p.77-78 (OLD-63).
    fixedMagicItems: [{ id: 'mi-orc-skin-drum' }],
    specialRules: [
      'Special character — Paladin of a Wardancer unit',
      'Two hand weapons',
      'Immune to psychology; Dodge (5+ vs shooting & close combat, incl. breath)',
      'Orc-Skin Drum (+25)',
    ],
  },
  {
    id: 'we-sceolan',
    name: 'Sceolan',
    nameEs: 'Sceolan',
    role: 'character',
    pointsPerModel: 106,
    statLine: elf({ WS: 6, BS: 6, S: 4, T: 4, W: 2, I: 8, A: 3, Ld: 9 }),
    isCharacter: true,
    characterRank: 'hero',
    max: 1,
    // Elfos Silvanos p.78 (OLD-63).
    fixedMagicItems: [{ id: 'mi-bronze-shield' }, { id: 'mi-bow-of-loren' }],
    specialRules: [
      'Special character (Hero)',
      'Sword, Longbow, Light armour & Shield',
      'Bronze Shield (+10), Bow of Loren (+50)',
    ],
  },
  {
    id: 'we-drycha',
    name: 'Drycha the Dryad',
    nameEs: 'Drycha la Dríade',
    role: 'character',
    pointsPerModel: 60,
    statLine: { M: 5, WS: 5, BS: 3, S: 5, T: 4, W: 2, I: 4, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['we-dryads'],
    max: 1,
    specialRules: [
      'Special character — Paladin of a Dryad unit',
      "Dryad's Lament (enemy Ld test or cannot move/shoot)",
      '4+ ward save vs all attacks (incl. magical fire)',
      'Immune to psychology',
      'Metamorphosis (tree form)',
      'No forest movement penalty',
    ],
  },
  {
    id: 'we-skaw',
    name: 'Skaw the Falconer',
    nameEs: 'Skaw el Halconero',
    role: 'character',
    pointsPerModel: 51,
    statLine: elf({ WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    max: 1,
    // Elfos Silvanos p.79 (OLD-63).
    fixedMagicItems: [{ id: 'mi-claw-scourge' }],
    fixedExtras: [{ id: 'falcons', name: 'Falcons', nameEs: 'Halcones', points: 15 }],
    specialRules: [
      'Special character — Paladin of a Warrior or Scout unit (Beastmaster, Paladin-type)',
      'Hand weapon & three Falcons (S3 missile/close attacks, 60cm)',
      'Claw Scourge (+25) — strikes first, victim -1 Attack',
      'Falcons (+15)',
    ],
  },
  {
    id: 'we-gruarth',
    name: 'Gruarth, Lord of the Beasts',
    nameEs: 'Gruarth, Señor de las Bestias',
    role: 'character',
    pointsPerModel: 90,
    statLine: elf({ WS: 5, BS: 5, S: 4, T: 4, W: 2, I: 7, A: 2, Ld: 8 }),
    isCharacter: true,
    characterRank: 'champion',
    max: 1,
    // Elfos Silvanos p.80 (OLD-63).
    fixedMagicItems: [{ id: 'mi-bolas' }],
    fixedExtras: [
      {
        id: 'sabre-tooth-tigers',
        name: 'Sabre-Tooth Tigers Colmillo & Garra',
        nameEs: 'Tigres Dientes de Sable Colmillo y Garra',
        points: 66,
      },
    ],
    specialRules: [
      'Special character (Beastmaster, Paladin-type — one magic item, always Bolas)',
      'Hand weapon; animal-skin cloak (5+ save vs shooting & close combat)',
      'Sabre-Tooth Tigers Colmillo & Garra (+66)',
      'Bolas (+10) — S4, save -1, once per battle',
    ],
  },

  // ===== Regiments (25%+) =====
  {
    id: 'we-archers',
    championKit: ['longbow'],
    name: 'Glade Guard',
    nameEs: 'Guardia del Claro',
    role: 'regiment',
    pointsPerModel: 11,
    statLine: elf(),
    minSize: 5,
    specialRules: ['Longbow & hand weapon', 'May carry a magic standard'],
  },
  {
    id: 'we-glade-guard',
    championKit: ['spear'],
    name: 'Wardens of the Glade',
    nameEs: 'Guardianes del Bosque',
    role: 'regiment',
    pointsPerModel: 9,
    statLine: elf(),
    minSize: 5,
    options: [LIGHT_ARMOUR_2, SHIELD_1],
    specialRules: ['Spear & hand weapon', 'May carry a magic standard'],
  },
  {
    id: 'we-wardancers',
    championKit: [],
    name: 'Wardancers',
    nameEs: 'Danzarines Guerreros',
    role: 'regiment',
    pointsPerModel: 20,
    statLine: elf({ WS: 5, BS: 5 }),
    minSize: 5,
    options: [SHIELD_1],
    specialRules: [
      'Two hand weapons',
      'Immune to psychology',
      '6+ unmodifiable save (5+ with shields, only if fighting with one weapon)',
      'War dances',
    ],
  },
  {
    id: 'we-wild-rider-knights',
    championKit: ['shield'],
    name: 'Wood Elf Knights',
    nameEs: 'Caballeros Elfos Silvanos',
    role: 'regiment',
    pointsPerModel: 27,
    statLine: elf({ I: 7 }),
    mount: { name: 'Elven Steed', nameEs: 'Corcel Élfico', statLine: ELVEN_STEED_MOUNT.statLine! },
    minSize: 5,
    options: [LIGHT_ARMOUR_4, SPEAR_2, CAV_LANCE_4, LONGBOW_6, BARDING_8],
    specialRules: [
      'Hand weapon & shield; Elven Steed (5+ save)',
      'May skirmish if armed with bows',
      'No forest movement penalty',
      'Feigned Flight',
      'May carry a magic standard',
    ],
  },
  {
    id: 'we-warhawk-riders',
    championKit: [],
    name: 'War Hawk Riders',
    nameEs: 'Jinetes de Halcón',
    role: 'regiment',
    pointsPerModel: 30,
    statLine: elf({ WS: 5, I: 7 }),
    mount: { name: 'War Hawk', nameEs: 'Halcón de Guerra', statLine: WAR_HAWK_MOUNT.statLine!, specialRules: ['Flying'] },
    minSize: 5,
    options: [SHIELD_2, LIGHT_ARMOUR_4, SPEAR_2, LONGBOW_6],
    specialRules: ['Hand weapon; War Hawk mount (6+ save), Flying', 'Skirmishers (always skirmish)'],
  },
  {
    id: 'we-scouts',
    championKit: ['longbow'],
    name: 'Scouts',
    nameEs: 'Exploradores',
    role: 'regiment',
    pointsPerModel: 16,
    statLine: elf({ WS: 5, BS: 5 }),
    minSize: 5,
    specialRules: ['Longbow & hand weapon', 'Scouts', 'Skirmishers', 'Special deployment'],
  },
  {
    id: 'we-waywatchers',
    championKit: ['longbow'],
    name: 'Waywatchers',
    nameEs: 'Forestales',
    role: 'regiment',
    pointsPerModel: 18,
    statLine: elf({ WS: 5, BS: 5 }),
    minSize: 5,
    max: 1,
    specialRules: [
      '0-1 unit',
      'Longbow & hand weapon',
      'Skirmishers',
      'Special deployment',
      'May hide in forests',
      'May place Traps',
    ],
  },
  {
    id: 'we-dryads',
    name: 'Dryads',
    nameEs: 'Dríades',
    role: 'regiment',
    pointsPerModel: 35,
    statLine: { M: 5, WS: 4, BS: 3, S: 4, T: 4, W: 2, I: 4, A: 2, Ld: 8 },
    minSize: 5,
    specialRules: [
      'Forest spirit',
      '5+ ward save (incl. magical fire)',
      'No forest movement penalty',
      'Metamorphosis (tree form)',
    ],
  },
  {
    id: 'we-war-chariot',
    championKit: ['light-armour'],
    name: 'War Chariot',
    nameEs: 'Carruaje de Guerra',
    role: 'chariot',
    pointsPerModel: 76,
    statLine: { M: 5, WS: 4, BS: 4, S: 3, T: 3, W: 1, I: 6, A: 1, Ld: 8 },
    minSize: 1,
    profiles: WAR_CHARIOT_PROFILES,
    options: [SHIELD_1, LONGBOW_3, JAVELIN_1, SPEAR_1, THIRD_CREWMAN, SCYTHED_WHEELS, EXTRA_STEEDS, CHARIOT_BARDING],
    specialRules: [
      'Drawn by 2 Elven Steeds; 2 crew with light armour (6+ save)',
      'May carry a magic standard',
      'Equos Kindred only',
    ],
  },

  // ===== Treemen (Regiments, OLD-73) =====
  {
    id: 'we-treeman',
    name: 'Treeman',
    nameEs: 'Hombre Árbol',
    // Elfos Silvanos p.66 and p.68 (OLD-73): a Regiment-section entry ("no es necesario organizar a
    // los Hombres Árbol en unidades"), so a lone Treeman is legal and has no command group.
    role: 'regiment',
    noCommand: true,
    pointsPerModel: 280,
    statLine: { M: 6, WS: 8, BS: 3, S: 6, T: 7, W: 6, I: 2, A: 4, Ld: 9 },
    specialRules: [
      'Causes fear',
      'Woody Skin (5+ unmodifiable save)',
      'Double damage from magical fire',
      'Hatred of Orcs & Goblins',
      'No forest movement penalty',
      'Demolishing Blow',
      '0-1 per 1,000 pts',
    ],
  },

  // ===== Monsters (0-25%) =====
  {
    id: 'we-giant-eagle',
    name: 'Giant Eagle',
    nameEs: 'Águila Gigante',
    role: 'monster',
    pointsPerModel: 75,
    statLine: { M: 2, WS: 7, BS: 0, S: 5, T: 4, W: 3, I: 5, A: 2, Ld: 8 },
    specialRules: ['Flying'],
  },
  {
    id: 'we-unicorn',
    name: 'Unicorn',
    nameEs: 'Unicornio',
    role: 'monster',
    pointsPerModel: 90,
    // Profile p.69.
    statLine: { M: 9, WS: 5, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 9 },
    specialRules: ['Magic resistance'],
  },
  {
    id: 'we-pegasus',
    name: 'Pegasus',
    nameEs: 'Pegaso',
    role: 'monster',
    pointsPerModel: 50,
    // Profile p.69.
    statLine: { M: 8, WS: 3, BS: 0, S: 4, T: 4, W: 3, I: 4, A: 2, Ld: 5 },
    specialRules: ['Flying'],
  },
  {
    id: 'we-forest-dragon',
    name: 'Forest Dragon',
    nameEs: 'Dragón Forestal',
    role: 'monster',
    pointsPerModel: 450,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
    specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'we-dragon',
    name: 'Dragon',
    nameEs: 'Dragón',
    role: 'monster',
    pointsPerModel: 450,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
    specialRules: ['Flying', 'Terror', 'Large target', 'Great Dragon 600 / Emperor Dragon 750'],
  },
  {
    id: 'we-great-dragon',
    name: 'Great Dragon',
    nameEs: 'Gran Dragón',
    role: 'monster',
    pointsPerModel: 600,
    // Profile p.69.
    statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 },
    specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'we-emperor-dragon',
    name: 'Emperor Dragon',
    nameEs: 'Dragón Emperador',
    role: 'monster',
    pointsPerModel: 750,
    // Profile p.69.
    statLine: { M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 },
    specialRules: ['Flying', 'Terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'we-griffon',
    name: 'Griffon',
    nameEs: 'Grifo',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'we-hippogriff',
    name: 'Hippogriff',
    nameEs: 'Hipogrifo',
    role: 'monster',
    pointsPerModel: 145,
    statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
    specialRules: ['Flying', 'Large target'],
  },
  {
    id: 'we-swarms',
    name: 'Swarms',
    nameEs: 'Enjambres',
    role: 'monster',
    pointsPerModel: 100,
    statLine: { M: 6, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    specialRules: ['Rats/Toads/Lizards/Bats/Snakes/Insects-Spiders/Scorpions — see Bestiary for per-type Movement'],
  },
]

export const WOOD_ELVES: Army = {
  id: 'wood-elves',
  name: 'Wood Elves',
  nameEs: 'Elfos Silvanos',
  composition: STANDARD_5E_COMPOSITION,
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    ratioCaps: [
      { unitId: 'we-treeman', perPoints: 1000, countModels: true, labelEn: 'Treeman', labelEs: 'Hombre Árbol' },
    ],
  },
}
