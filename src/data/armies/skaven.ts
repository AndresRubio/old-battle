import type { Army, EquipmentOption, MountOption, StatLine, UnitProfile } from '../types'
import { STANDARD_5E_COMPOSITION } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// Skaven — data transcribed from the official Skaven army list
// (1995, by Andy Chambers), the 4th/5th-edition army book.
// Points, profiles, equipment costs and 0-1 limits are taken directly from the
// book's army list (pp. 58-67), monster list (p. 68), special characters
// (pp. 69-74) and bestiary (pp. 50-57).
//
// NOTE: the book gives Movement in centimetres; values here are converted to
// the inches used elsewhere in the app (12cm→5", 15→6, 20→8, 10→4).
// Stat columns in the book are M / HA(WS) / HP(BS) / F(S) / R(T) / H(W) / I / A / L(Ld).

const skaven = (over: Partial<StatLine> = {}): StatLine => ({
  M: 5, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 4, A: 1, Ld: 5, ...over,
})

// --- Army-specific equipment options (per-model costs, from the equipment list
//     p.59 and the per-unit option lines pp.63-67). Same `id` = mutually exclusive
//     slot reused across units at the unit's own price (cf. Dark Elves). ---
const SPEARS_HALF: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 0.5 }
const SHIELD_SK: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 0.5 }
// Stormvermin pay a full point (p.63); the Slaves pay half (p.65).
const SHIELD_1: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 1 }
const HALBERD_2: EquipmentOption = { id: 'halberd', name: 'Halberds', pointsPerModel: 2 }
const TWO_HAND_2: EquipmentOption = { id: 'two-hand', name: 'Weapons with two hands', pointsPerModel: 2 }
const ADD_HAND_WEAPON: EquipmentOption = { id: 'add-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 }
const LIGHT_ARMOUR_1: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 1 }
const LIGHT_ARMOUR_2: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 }

// The Jezzail's crew armour (p.67): "La dotación de un Mosquete Jezzail puede equiparse con
// armaduras ligeras a un coste de +4 puntos por dotación". One price for both Skaven, stored
// flat because a war machine is a single-model entry to `entryPoints`. OLD-25 had read "por
// miniatura" and charged 8. Neither the Jezzail nor the Warpfire Thrower (whose heavy armour
// is standard equipment) may buy extra crew.
const JEZZAIL_CREW_LIGHT_ARMOUR: EquipmentOption = {
  id: 'light-armour',
  name: 'Crew light armour',
  pointsPerModel: 4,
  flat: true,
  description: 'Light armour for the Jezzail\'s two Skaven crew (book p.67: +4 pts per crew).',
  descEs: 'Armaduras ligeras para los dos Skavens de la dotación del Jezzail (libro p.67: +4 ptos por dotación).',
}
const SLINGS_HALF: EquipmentOption = { id: 'slings', name: 'Slings', pointsPerModel: 0.5 }
// Sewer Runners pay a full point (p.64); the Slaves pay half (p.65).
const SLINGS_1: EquipmentOption = { id: 'slings', name: 'Slings', pointsPerModel: 1 }
const THROWING_STARS_1: EquipmentOption = { id: 'throwing-stars', name: 'Throwing stars', pointsPerModel: 1 }
const NETS_1: EquipmentOption = { id: 'nets', name: 'Nets', pointsPerModel: 1 }

// Skaven Sorcerer / Seer level upgrades — the book lists each level as a separate
// entry: Warlock Engineer (Brujo Ingeniero) 56 → Sorcerer Paladin (Paladín Brujo)
// 118 → Master of Sorcerers (Maestro de Brujos) 190; Grey Seers (Videntes Grises)
// are always Level 4 at 340 and are a separate character entry below.
// Deltas off the base 56: +62 / +134.
//
// OLD-37 — each level has its OWN profile in the p.62 table (M in cm; 12cm → 5"):
//   Brujo Ingeniero    12 3 3 3 4 1 5 1 5   (the unit's base statLine)
//   Paladín Brujo      12 3 3 4 4 2 5 1 6
//   Maestro de Brujos  12 3 3 4 4 3 6 2 7
//   (Vidente Gris 12 6 6 4 4 4 7 4 7 is the separate always-L4 entry below.)
const SK_WIZARD_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Sorcerer Paladin)', pointsPerModel: 62, magicItemSlotsDelta: 1, statLine: skaven({ WS: 3, BS: 3, S: 4, T: 4, W: 2, I: 5, A: 1, Ld: 6 }) },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Master of Sorcerers)', pointsPerModel: 134, magicItemSlotsDelta: 2, statLine: skaven({ WS: 3, BS: 3, S: 4, T: 4, W: 3, I: 6, A: 2, Ld: 7 }) },
]

// --- Character mounts. The Warlord, Warlock Engineer and Grey Seer entries
//     each say "may ride a monster" (the Grey Seer may also take a Screaming
//     Bell, which is a separate war-machine unit below — not a rideable mount
//     here). Monster mounts reuse the bestiary statlines and points defined in
//     the units list below, so no new values are introduced. ---
const CHIMERA_MOUNT: MountOption = {
  id: 'mount-quimera', name: 'Chimera', nameEs: 'Quimera',
  points: 250, statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
  specialRules: ['Large target'],
}
const BASILISK_MOUNT: MountOption = {
  id: 'mount-basilisk', name: 'Basilisk', nameEs: 'Basilisco',
  points: 150, statLine: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
  specialRules: ['Large target'],
}
const HYDRA_MOUNT: MountOption = {
  id: 'mount-hydra', name: 'Hydra', nameEs: 'Hidra',
  points: 225, statLine: { M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 },
  specialRules: ['Large target'],
}
const MANTICORE_MOUNT: MountOption = {
  id: 'mount-manticore', name: 'Manticore', nameEs: 'Mantícora',
  // Profile p.68.
  points: 200, statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
  specialRules: ['Large target'],
}
const WINGED_SERPENT_MOUNT: MountOption = {
  id: 'mount-winged-serpent', name: 'Winged Serpent', nameEs: 'Serpiente Alada',
  // Profile p.68.
  points: 180, statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
  specialRules: ['Flying'],
}

/** Monsters a Skaven character ("may ride a monster") may take as a mount. */
const SK_MONSTER_MOUNTS: MountOption[] = [
  CHIMERA_MOUNT, BASILISK_MOUNT, HYDRA_MOUNT, MANTICORE_MOUNT, WINGED_SERPENT_MOUNT,
]

const units: UnitProfile[] = [
  // ===== Characters (0-50%) =====
  {
    id: 'sk-warlord',
    name: 'Skaven Warlord',
    nameEs: 'Señor de la Guerra Skaven',
    role: 'character',
    pointsPerModel: 90,
    statLine: skaven({ WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 7, A: 4, Ld: 7 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    mounts: SK_MONSTER_MOUNTS,
    specialRules: ['Army General', 'Equipped with sword', 'May ride a monster', 'Up to 3 magic items'],
  },
  {
    id: 'sk-battle-standard',
    name: 'Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla',
    role: 'character',
    pointsPerModel: 77,
    statLine: skaven({ WS: 4, BS: 4, S: 4, T: 3, W: 1, I: 5, A: 2, Ld: 5 }),
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    specialRules: ['0-1', 'Army Battle Standard', 'Equipped with sword & battle standard', 'May carry one magic standard'],
  },
  {
    id: 'sk-chieftain',
    name: 'Skaven Chieftain',
    nameEs: 'Cabecilla Skaven',
    role: 'character',
    pointsPerModel: 59,
    statLine: skaven({ WS: 5, BS: 5, S: 4, T: 4, W: 2, I: 6, A: 3, Ld: 6 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: true,
    specialRules: ['Equipped with sword', 'Up to 2 magic items'],
  },
  {
    id: 'sk-plague-priest',
    name: 'Plague Priest of Clan Pestilens',
    nameEs: 'Sacerdote de la Plaga del Clan Pestilens',
    role: 'character',
    pointsPerModel: 73,
    statLine: skaven({ WS: 5, BS: 5, S: 4, T: 5, W: 2, I: 6, A: 3, Ld: 6 }),
    isCharacter: true,
    characterRank: 'hero',
    specialRules: ['Equipped with sword', 'Frenzy', 'One per regiment of Plague Monks', 'Up to 2 magic items'],
  },
  {
    id: 'sk-verminlord',
    name: 'Verminlord',
    nameEs: 'Señor Sabandija',
    role: 'character',
    pointsPerModel: 600,
    // Profile p.62.
    statLine: skaven({ M: 8, WS: 8, BS: 8, S: 8, T: 7, W: 7, I: 10, A: 8, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard4',
    // Skaven p.62 (OLD-69): the Doom Glaive is his only magic item, and it is not a pool card.
    magicItemSlots: 0,
    allowedMagicItems: [],
    lores: ['skaven', 'dark'],
    canBeGeneral: false,
    specialRules: [
      'Greater Daemon',
      '4+ ward save (daemonic aura)',
      'Terror (also causes fear)',
      'Doom Glaive (a hit causes 1D3 wounds)',
      'Level 4 wizard (Skaven & Dark Magic spells)',
      'Only magic item is the Doom Glaive; no other equipment',
    ],
  },
  // --- Wizards & Seers (pp.62) ---
  {
    id: 'sk-warlock-engineer',
    name: 'Warlock Engineer',
    nameEs: 'Ingeniero Brujo',
    role: 'character',
    pointsPerModel: 56,
    statLine: skaven({ WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 5, A: 1, Ld: 5 }),
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['skaven'],
    canBeGeneral: false,
    options: SK_WIZARD_LEVELS,
    mounts: SK_MONSTER_MOUNTS,
    specialRules: ['Wizard (Skaven magic)', 'Equipped with sword', 'May ride a monster', 'Usually wears no armour'],
  },
  {
    id: 'sk-grey-seer',
    name: 'Grey Seer',
    nameEs: 'Vidente Gris',
    role: 'character',
    pointsPerModel: 340,
    statLine: skaven({ WS: 6, BS: 6, S: 4, T: 4, W: 4, I: 7, A: 4, Ld: 7 }),
    isCharacter: true,
    characterRank: 'wizard4',
    lores: ['skaven'],
    canBeGeneral: false,
    mounts: SK_MONSTER_MOUNTS,
    specialRules: [
      'Always a Level 4 wizard (Skaven magic)',
      'Equipped with sword',
      'May ride a monster or a Screaming Bell',
      'Up to 4 magic items',
    ],
  },
  {
    id: 'sk-paladin',
    name: 'Skaven Paladin',
    nameEs: 'Paladín Skaven',
    role: 'character',
    pointsPerModel: 27,
    statLine: skaven({ WS: 4, BS: 4, S: 4, T: 3, W: 1, I: 5, A: 2, Ld: 5 }),
    isCharacter: true,
    characterRank: 'champion',
    // p.62: "Cualquier regimiento puede incluir un Paladín". The five that p.68 counts as Skaven regiments.
    leads: ['sk-stormvermin', 'sk-clanrats', 'sk-sewer-runners', 'sk-slaves', 'sk-plague-monks'],
    takesRegimentKit: true,
    specialRules: ['Leads a Skaven regiment', 'Armed as the rest of his unit', 'One magic item'],
  },

  // ===== Special characters (0-1 each) =====
  {
    id: 'sk-thanquol',
    name: 'Grey Seer Thanquol',
    nameEs: 'Vidente Gris Thanquol',
    role: 'character',
    pointsPerModel: 380,
    statLine: skaven({ WS: 6, BS: 6, S: 4, T: 4, W: 4, I: 7, A: 4, Ld: 7 }),
    isCharacter: true,
    characterRank: 'wizard4',
    lores: ['skaven'],
    canBeGeneral: true,
    max: 1,
    // Skaven p.69: "Destripahuesos +45"; he stays beside Thanquol at all times (OLD-63).
    fixedExtras: [{ id: 'boneripper', name: 'Boneripper (bodyguard)', nameEs: 'Destripahuesos (guardaespaldas)', points: 45 }],
    specialRules: [
      'Special character',
      'Replaces the army Warlord as General if taken',
      'Level 4 Grey Seer wizard',
      'No armour; fights with a sword (Boneripper uses his fangs & claws)',
      'Blessing of the Horned Rat (may pass a wound to a nearby model on 4+)',
      'May re-roll a failed Warpstone test',
      'Accompanied by his bodyguard Boneripper (+45 pts)',
      'Up to 4 magic items',
    ],
  },
  {
    id: 'sk-skrolk',
    name: 'Lord Skrolk, Plaguelord of Clan Pestilens',
    nameEs: 'Lord Skrolk, Señor de la Plaga del Clan Pestilens',
    role: 'character',
    pointsPerModel: 225,
    // Profile p.70.
    statLine: skaven({ WS: 6, BS: 4, S: 4, T: 5, W: 3, I: 7, A: 4, Ld: 7 }),
    isCharacter: true,
    characterRank: 'wizard2',
    // Skaven p.70 (OLD-69): up to three items, two of them always the Staff and the Liber.
    magicItemSlots: 3,
    lores: ['skaven'],
    canBeGeneral: true,
    max: 1,
    // Skaven p.70: "+75 Liber Bubonicus / +100 Báculo de Corrupción", two of his three items.
    fixedMagicItems: [{ id: 'mi-liber-bubonicus' }, { id: 'mi-staff-of-corruption' }],
    specialRules: [
      'Special character',
      'Replaces the army Warlord as General if taken',
      'Requires at least one regiment of Plague Monks',
      'Frenzy',
      'Terror (also causes fear)',
      'Aura of Pestilence (-1 WS/BS/I to models in base contact; Clan Pestilens immune)',
      'No armour; wields the Plague Censer & Liber Bubonicus',
      'Level 2 Plague wizard (Liber Bubonicus, +75 pts)',
      'Staff of Corruption (+100 pts)',
      'Up to 3 magic items total',
    ],
  },
  {
    id: 'sk-ikit-claw',
    name: 'Ikit Claw, Chief Warlock of Clan Skryre',
    nameEs: 'Ikit Garra, Brujo Jefe del Clan Skryre',
    role: 'character',
    pointsPerModel: 315,
    // Profile p.71.
    statLine: skaven({ WS: 5, BS: 3, S: 5, T: 4, W: 4, I: 8, A: 3, Ld: 9 }),
    isCharacter: true,
    characterRank: 'wizard4',
    // Skaven p.71 (OLD-73): "puede elegir libremente sus hechizos de cualquier mazo de Hechizos
    // Mágicos, excepto del correspondiente a los hechizos de la magia ¡Waaagh!"
    lores: ['skaven', 'battle', 'high', 'dark', 'necromantic'],
    canBeGeneral: true,
    max: 1,
    // Skaven p.71: "+25 Tormenta Demoníaca", his first magic item.
    fixedMagicItems: [{ id: 'mi-daemonic-storm' }],
    specialRules: [
      'Special character',
      'Replaces the army Warlord as General if taken (must spend 25% on war machines)',
      'Level 4 wizard',
      'Immune to psychology',
      'Carries a warp-pistol (S5, -3 save) and warpfire globes',
      'The Storm Daemon (Tormenta Demoníaca) halberd: S6, casts Warp Lightning (1D6 hits)',
      'The Claw of Ikit (warp arm: +1 S, built-in Warpfire Thrower)',
      'Must take the Storm Daemon as his first magic item (+25 pts); up to 4 magic items',
    ],
  },
  {
    id: 'sk-throt',
    name: 'Throt the Unclean, Master Moulder',
    nameEs: 'Throt el Inmundo, Maestro Moldeador',
    role: 'character',
    pointsPerModel: 70,
    statLine: skaven({ WS: 5, BS: 3, S: 5, T: 4, W: 2, I: 6, A: 4, Ld: 8 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    max: 1,
    // Skaven p.72 (OLD-73): "el primer objeto mágico que elija debe ser el Amuleto de Piedra de
    // Disformidad" (+10 on top of the 70); the second item is free.
    fixedMagicItems: [{ id: 'mi-amulet-of-warpstone-fragment' }],
    specialRules: [
      'Special character (Chieftain-level Beastmaster)',
      'Must take at least one Clan Moulder beast pack; cannot lead any other unit',
      'Heavy armour; fights with a sword & a Man-Catcher (Atrapa Hombres)',
      'Man-Catcher: extra attack — on a hit, target with T5 or less dies (no save)',
      'Must take the Warpstone Amulet as his first magic item (+10 pts)',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'sk-snitch',
    name: 'Deathmaster Snikch, Chief Assassin of Clan Eshin',
    nameEs: 'Maestro de la Muerte Snikch, Asesino Jefe del Clan Eshin',
    role: 'character',
    pointsPerModel: 230,
    // Profile p.73.
    statLine: skaven({ M: 6, WS: 8, BS: 6, S: 4, T: 4, W: 3, I: 10, A: 5, Ld: 9 }),
    isCharacter: true,
    characterRank: 'hero',
    // Skaven p.73 (OLD-69): up to three items, the first two the Brazaletes and the Capa.
    magicItemSlots: 3,
    canBeGeneral: false,
    max: 1,
    // Skaven p.73: the first two of his three items are the Brazaletes (+40) and the Capa (+75).
    fixedMagicItems: [{ id: 'mi-bracelets-of-power' }, { id: 'mi-cloak-of-shadows' }],
    specialRules: [
      'Special character',
      'Independent character — may only join Sewer Runners or act alone',
      'Infiltration (deploys after the enemy, outside line of sight)',
      'Wields three Weeping Blades (-2 save, each hit 1D3 wounds) plus throwing stars',
      'Dodge — avoids one hit/spell/shot on 4+',
      'The Cloak of Shadows (+75 pts): cannot be shot/charged unless enemy rolls 6+)',
      'The Bracers of Power (+40 pts): doubles his Strength to max 10 thrice per game)',
      'Up to 3 magic items total',
    ],
  },
  {
    id: 'sk-queek',
    name: 'Warlord Queek Headtaker',
    nameEs: 'Señor de la Guerra Queek Cazacabezas',
    role: 'character',
    pointsPerModel: 138,
    statLine: skaven({ WS: 7, BS: 6, S: 4, T: 4, W: 3, I: 7, A: 4, Ld: 8 }),
    isCharacter: true,
    characterRank: 'lord',
    // Skaven p.74 (OLD-69): up to four items, the first two the Degolladora and the Armadura.
    magicItemSlots: 4,
    canBeGeneral: true,
    max: 1,
    // Skaven p.74: the first two of his four items are the Degolladora (+50) and the Armadura (+50).
    fixedMagicItems: [{ id: 'mi-dwarf-cleaver' }, { id: 'mi-warpstone-armour' }],
    specialRules: [
      'Special character',
      'Replaces the army Warlord as General if taken; requires at least one Skaven Warriors regiment',
      'Heavy armour; fights with a sword and a pick (+1 attack, total 5 Attacks)',
      'Hatred (Dwarfs, Orcs & Goblins)',
      'Issues and accepts challenges (+1 to hit / +1 to wound when challenging)',
      'Dwarf Gouger (Degolladora de Enanos, +50 pts): -3 save, 2 wounds; vs Dwarfs wounds on 2+',
      'Warpstone Armour (Armadura de Disformidad, +50 pts): 4+ save, attacker takes an S3 hit)',
      'Up to 4 magic items total',
    ],
  },

  // ===== Regiments (25%+) =====
  {
    id: 'sk-stormvermin',
    championKit: ['light-armour'],
    name: 'Stormvermin',
    nameEs: 'Guerreros Alimaña',
    role: 'regiment',
    pointsPerModel: 9.5,
    // Profile p.63.
    statLine: skaven({ WS: 4, BS: 3, S: 4, I: 5, Ld: 5 }),
    minSize: 5,
    max: 1,
    options: [HALBERD_2, TWO_HAND_2, SHIELD_1],
    specialRules: [
      '0-1 regiment',
      'Light armour (6+ save)',
      'Hand weapons',
      'May carry a magic standard',
      'May be accompanied by up to 2 Poison Wind Globadier teams & 1 Warpfire Thrower',
    ],
  },
  {
    id: 'sk-clanrats',
    championKit: ['light-armour', 'shield'],
    name: 'Skaven Clanrats',
    nameEs: 'Guerreros Skaven',
    role: 'regiment',
    pointsPerModel: 6,
    statLine: skaven(),
    minSize: 5,
    options: [SPEARS_HALF],
    specialRules: [
      'Light armour & shield (5+ save)',
      'Swords, maces or other hand weapons',
      'May be accompanied by up to 2 Poison Wind Globadier teams & 1 Warpfire Thrower',
    ],
  },
  {
    id: 'sk-sewer-runners',
    championKit: [],
    name: 'Sewer Runners of Clan Eshin',
    nameEs: 'Correalcantarillas del Clan Eshin',
    role: 'regiment',
    pointsPerModel: 12,
    // Profile p.64.
    statLine: skaven({ M: 6, WS: 4, BS: 4, S: 4, I: 5, Ld: 7 }),
    minSize: 5,
    max: 1,
    options: [ADD_HAND_WEAPON, LIGHT_ARMOUR_2, THROWING_STARS_1, SLINGS_1, NETS_1],
    specialRules: [
      '0-1 regiment',
      'Swords & hand weapons; no save unless armour bought',
      'Scouts / deploy as skirmishers after the enemy',
      'Throwing stars resolve as throwing knives; nets count as shields',
    ],
  },
  {
    id: 'sk-assassins',
    name: 'Assassins of Clan Eshin',
    nameEs: 'Asesinos del Clan Eshin',
    role: 'regiment',
    pointsPerModel: 30,
    // Profile p.64.
    statLine: skaven({ M: 6, WS: 5, BS: 4, S: 4, T: 3, I: 5, A: 2, Ld: 7 }),
    minSize: 1,
    // Bought to hide inside another regiment, never fielded as a rank and file
    // of their own — so no standard bearer or musician to buy, as with the
    // Night Goblin Fanatics and the Norse Berserkers.
    noCommand: true,
    options: [],
    specialRules: [
      'Weeping Blades (Espadas Supurantes) & light armour (6+ save)',
      'Up to 2 may hide in each Stormvermin, Clanrat or Sewer Runner regiment',
      'See bestiary for full Assassin rules',
    ],
  },
  {
    id: 'sk-slaves',
    championKit: [],
    name: 'Skaven Slaves',
    nameEs: 'Esclavos Skaven',
    role: 'regiment',
    pointsPerModel: 2.5,
    statLine: skaven({ WS: 2, BS: 2, Ld: 4 }),
    minSize: 5,
    options: [SPEARS_HALF, SLINGS_HALF, SHIELD_SK],
    specialRules: [
      'Swords, garrotes or hand weapons; no armour',
      'Expendable — only OTHER Slave regiments test for panic when they flee',
    ],
  },
  {
    id: 'sk-plague-monks',
    championKit: [],
    name: 'Plague Monks of Clan Pestilens',
    nameEs: 'Monjes de la Plaga del Clan Pestilens',
    role: 'regiment',
    pointsPerModel: 6,
    // Profile p.65.
    statLine: skaven({ T: 4 }),
    minSize: 5,
    options: [ADD_HAND_WEAPON, LIGHT_ARMOUR_2],
    specialRules: [
      'Hand weapons',
      'Frenzy',
      'May carry a magic standard',
      'May be accompanied by Plague Censer Bearers (up to half the unit size, max 10)',
    ],
  },
  {
    id: 'sk-plague-censer-bearers',
    name: 'Plague Censer Bearers',
    nameEs: 'Portaincensarios de la Plaga',
    role: 'regiment',
    pointsPerModel: 15,
    // Profile p.65.
    statLine: skaven({ WS: 4, BS: 0, S: 4, T: 4, Ld: 5 }),
    minSize: 1,
    // They accompany a Plague Monk regiment rather than forming one, so the
    // command models belong to the regiment they escort.
    noCommand: true,
    options: [],
    specialRules: [
      'Plague Censer (no armour save)',
      'Frenzy',
      'Accompany a Plague Monk regiment (up to half its size)',
      'See bestiary for full Plague Censer Bearer rules',
    ],
  },
  {
    id: 'sk-beastmasters',
    name: 'Clan Moulder Beastmasters',
    nameEs: 'Domadores del Clan Moulder',
    role: 'regiment',
    pointsPerModel: 10,
    statLine: skaven({ WS: 4, BS: 4, T: 3, I: 4, Ld: 7 }),
    minSize: 1,
    // A pack of Giant Rats or Rat Ogres led by its keepers — the same construct
    // as the three Norse Beastmaster entries, which take no command group.
    noCommand: true,
    options: [ADD_HAND_WEAPON],
    specialRules: [
      'Swords/hand weapons & light armour (6+ save)',
      'Each Beastmaster controls 1-6 Giant Rats (+2.5 pts each) or Rat Ogres (+43 pts each)',
      'Giant Rats and Rat Ogres may never be mixed in the same unit',
      'Giant Rat: M6 WS3 S3 T3 W1 I4 A1 Ld5 — Rat Ogre: M6 WS4 S5 T5 W3 I5 A2 Ld5',
    ],
  },
  {
    id: 'sk-globadiers',
    name: 'Poison Wind Globadiers of Clan Skryre',
    nameEs: 'Globadiers de Viento Venenoso del Clan Skryre',
    role: 'regiment',
    pointsPerModel: 20,
    statLine: skaven(),
    minSize: 1,
    options: [LIGHT_ARMOUR_1],
    specialRules: [
      'Hand weapons & poison wind globes',
      'May accompany Stormvermin/Clanrat regiments, or form skirmisher units',
      'See bestiary for full Globadier rules',
    ],
  },

  // ===== War machines (0-25%) =====
  {
    id: 'sk-warpfire-thrower',
    name: 'Warpfire Thrower of Clan Skryre',
    nameEs: 'Lanzallamas de Disformidad del Clan Skryre',
    role: 'warmachine',
    pointsPerModel: 70,
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 4, A: 1, Ld: 5 },
    specialRules: [
      'Two-Skaven weapon team (crew armed with hand weapons, heavy armour 5+)',
      'Warpfire Thrower: flame template, S5, -2 save, 1D3 wounds',
      'One may accompany each Stormvermin/Clanrat regiment, or form weapon-team units',
    ],
  },
  {
    id: 'sk-jezzail',
    name: 'Jezzail of Clan Skryre',
    nameEs: 'Jezzail del Clan Skryre',
    role: 'warmachine',
    pointsPerModel: 30,
    statLine: skaven(),
    options: [JEZZAIL_CREW_LIGHT_ARMOUR],
    specialRules: [
      'Two-Skaven weapon team (crew armed with hand weapons)',
      'Jezzail rifle: range 90cm (36"), S5, -3 save, 1D3 wounds',
      'Units of 5+ Jezzails; smaller groups form a single unit',
    ],
  },
  {
    id: 'sk-doomwheel',
    name: 'Doomwheel',
    nameEs: 'Rueda de Muerte',
    role: 'warmachine',
    pointsPerModel: 150,
    // OLD-47 — the book prints the Doomwheel as four rows, and prints them
    // twice: the war-machine rules on printed p.31 = PDF 33 and the army list
    // on printed p.67 = PDF 69. Both read the same, so there is no
    // bestiary-versus-list conflict to arbitrate here:
    //   Generador de Piedra Disformidad  -   -  -  -  5 Especial -  -  -
    //   Rueda                            7D6 -  -  7  7  3       1  -  -
    //   Ingeniero Brujo                  12  4  4  4  3  1       5  2  10
    //   Ratas                            -   3  0  3  2  6       1  6  10
    // The one cell that differs is the Engineer's M: 12 on p.31 and 5 on p.67.
    // Those are the same speed in different units (12cm = 5"), and every other
    // row on p.67 is in centimetres, so p.67 printed that cell in inches. The
    // data stores inches, hence M 5, which the Spanish UI prints back as 12cm.
    //
    // The entry used to read M 7, S 0, Ld 5 with WS/BS/A at 0. None of that is
    // printed: the Wheel has S 7, and the book puts a dash in those columns.
    statLine: { S: 7, T: 7, W: 3, I: 1 },
    statNotes: { M: '7D6cm', WS: '–', BS: '–', A: '–', Ld: '–' },
    profiles: [
      {
        name: 'Warpstone Generator', nameEs: 'Generador de Piedra de Disformidad',
        statLine: { T: 5 },
        statNotes: { W: 'Special' }, statNotesEs: { W: 'Especial' },
      },
      {
        name: 'Warlock Engineer', nameEs: 'Ingeniero Brujo',
        statLine: { M: 5, WS: 4, BS: 4, S: 4, T: 3, W: 1, I: 5, A: 2, Ld: 10 },
        specialRules: ['Heavy armour (5+ save) and a pistol'],
      },
      {
        name: 'Rats', nameEs: 'Ratas',
        statLine: { WS: 3, BS: 0, S: 3, T: 2, W: 6, I: 1, A: 6, Ld: 10 },
        specialRules: ['Immune to psychology and never takes Break tests'],
      },
    ],
    specialRules: [
      'Warpstone-powered war machine; moves 7D6cm erratically',
      'Each wound on the rats cuts 1D6 from its Movement; six kills them all and it stops',
      'Discharges warp-lightning',
      'See War Machines section for full rules',
    ],
  },
  {
    id: 'sk-screaming-bell',
    name: 'Screaming Bell',
    nameEs: 'Campana Gritona',
    role: 'warmachine',
    pointsPerModel: 200,
    // p.67 prints two rows: "Carruaje de la Campana - - - 7 7 6 1 - -" and
    // "Campanero 12 3 3 4 3 1 4 1 4".
    statLine: { S: 7, T: 7, W: 6, I: 1 },
    statNotes: { M: '–', WS: '–', BS: '–', A: '–', Ld: '–' },
    profiles: [
      { name: 'Bellringer', nameEs: 'Campanero', statLine: { M: 5, WS: 3, BS: 3, S: 4, T: 3, W: 1, I: 4, A: 1, Ld: 4 } },
    ],
    specialRules: [
      'Mount for a Grey Seer (one per Grey Seer taken from Characters)',
      'Belltower carriage (T7 W6); Bellringer crew (Campanero)',
      'See War Machines section for full rules',
    ],
  },

  // ===== Monsters (0-25%) =====
  // p.68: one Rat Swarm at 50 pts per Skaven regiment (the ratio cap below), any more at the
  // usual 100. Two entries, so each base shows and charges its own price.
  {
    id: 'sk-rat-swarms',
    name: 'Rat Swarms (half price)',
    nameEs: 'Enjambres de Ratas (mitad de coste)',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 6, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    specialRules: [
      'Cost is 50 pts/base (half normal); one base per Skaven regiment at this price, then 100 pts each',
      'All Rat Swarms form a single unit',
      'Immune to psychology & break tests',
      'No armour save',
    ],
  },
  {
    id: 'sk-rat-swarms-full',
    name: 'Rat Swarms (full price)',
    nameEs: 'Enjambres de Ratas (coste normal)',
    role: 'monster',
    pointsPerModel: 100,
    statLine: { M: 6, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    specialRules: [
      'Cost is 50 pts/base (half normal); one base per Skaven regiment at this price, then 100 pts each',
      'All Rat Swarms form a single unit',
      'Immune to psychology & break tests',
      'No armour save',
    ],
  },
  {
    id: 'sk-quimera',
    name: 'Chimera',
    nameEs: 'Quimera',
    role: 'monster',
    pointsPerModel: 250,
    statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
    specialRules: ['Large target'],
  },
  {
    id: 'sk-basilisk',
    name: 'Basilisk',
    nameEs: 'Basilisco',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    specialRules: ['Large target'],
  },
  {
    id: 'sk-giant-scorpion',
    name: 'Giant Scorpion',
    nameEs: 'Escorpión Gigante',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: [],
  },
  {
    id: 'sk-giant-spider',
    name: 'Giant Spider',
    nameEs: 'Araña Gigantesca',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: [],
  },
  {
    id: 'sk-harpy',
    name: 'Harpy',
    nameEs: 'Harpía',
    role: 'monster',
    pointsPerModel: 15,
    statLine: { M: 4, WS: 4, BS: 0, S: 4, T: 4, W: 2, I: 2, A: 1, Ld: 6 },
    specialRules: ['Flying'],
  },
  {
    id: 'sk-hydra',
    name: 'Hydra',
    nameEs: 'Hidra',
    role: 'monster',
    pointsPerModel: 225,
    statLine: { M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 },
    specialRules: ['Large target'],
  },
  {
    id: 'sk-manticore',
    name: 'Manticore',
    nameEs: 'Mantícora',
    role: 'monster',
    pointsPerModel: 200,
    // Profile p.68.
    statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
    specialRules: ['Large target'],
  },
  {
    id: 'sk-winged-serpent',
    name: 'Winged Serpent',
    nameEs: 'Serpiente Alada',
    role: 'monster',
    pointsPerModel: 180,
    // Profile p.68.
    statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
    specialRules: ['Flying'],
  },
  {
    id: 'sk-swarms',
    name: 'Swarms',
    nameEs: 'Enjambres',
    role: 'monster',
    pointsPerModel: 100,
    statLine: { M: 4, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    specialRules: [
      'Toads/Lizards/Snakes/Insects/Scorpions: M4',
      'Bats: M8',
      'Immune to psychology & break tests',
    ],
  },
]

export const SKAVEN: Army = {
  id: 'skaven',
  name: 'Skaven',
  nameEs: 'Skaven',
  composition: STANDARD_5E_COMPOSITION,
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    ratioCaps: [
      // p.68: Giant Rats, Rat Ogres, Censer Bearers and Globadiers do not count.
      { unitId: 'sk-rat-swarms', perUnit: { ids: ['sk-stormvermin', 'sk-clanrats', 'sk-sewer-runners', 'sk-slaves', 'sk-plague-monks'] }, labelEn: 'Rat Swarms (half price)', labelEs: 'Enjambres de Ratas (mitad de coste)' },
      { unitId: 'sk-plague-priest', perUnit: { ids: ['sk-plague-monks'] }, labelEn: 'Plague Priest of Clan Pestilens', labelEs: 'Sacerdote de la Plaga del Clan Pestilens' },
      {
        unitId: 'sk-plague-censer-bearers',
        countModels: true,
        perUnit: { ids: ['sk-plague-monks'], multiplier: 0.5, countModels: true },
        absoluteMax: 10,
        labelEn: 'Plague Censer Bearers',
        labelEs: 'Portaincensarios de la Plaga',
      },
    ],
    dependencies: [
      { unitId: 'sk-skrolk', requiresAnyOf: ['sk-plague-monks'], labelEn: 'Lord Skrolk, Plaguelord of Clan Pestilens', labelEs: 'Lord Skrolk, Señor de la Plaga del Clan Pestilens' },
      { unitId: 'sk-queek', requiresAnyOf: ['sk-clanrats', 'sk-stormvermin'], labelEn: 'Warlord Queek Headtaker', labelEs: 'Señor de la Guerra Queek Cazacabezas' },
      // FAQ v2.20 §35.3: Assassins cannot be fielded on their own — only within a Sewer (Gutter) Runner unit.
      { unitId: 'sk-assassins', requiresAnyOf: ['sk-sewer-runners'], labelEn: 'Assassins of Clan Eshin', labelEs: 'Asesinos del Clan Eshin' },
    ],
  },
}
