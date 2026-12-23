import type { Army, EquipmentOption, MountOption, ProfileBlock, UnitProfile } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// Norse (Norsca) — data transcribed from the 1994 Citadel Journal "Warhammer
// Armies – Norse" series by Ian Pickstock & Gavin Thorpe: Norse Bestiary
// (issue 6), Norse Army List (issue 7), Norse War Mammoths (issue 8) and Norse
// Special Characters (issue 8).
//
// NOTE: this source is in English and gives Movement already in inches, so the M
// values here are exactly as printed. Stat columns are M/WS/BS/S/T/W/I/A/Ld.
// The army list corrects two Bestiary errata and those corrections are used
// here: Huscarls are Ld 7 (not 8), and Beastmasters may NOT mix Snow Trolls,
// Giant Wolves and Bears within a single unit.
//
// Army selection (issue 7): Characters 0-50%, Regiments 25%+, Monsters 0-25%.
// The Norse have NO war machines ("a Norse army does not have any War
// Machines") and NO allies — encoded in the inline `composition` below.
//
// Berserkers and Ulfjarls have odd profiles (M 2D6, A 2-10 / D-based); the
// statLine stores representative values and the real rule is spelled out in
// specialRules.

// --- Shared per-model equipment options (army-list costs). ---
const SHIELDS_1: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 1 }
const SPEARS_1: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 1 }
const DOUBLE_HANDED_2: EquipmentOption = { id: 'double-handed', name: 'Double-handed weapons', pointsPerModel: 2 }
const EXTRA_HAND_WEAPON_1: EquipmentOption = { id: 'extra-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 }
const BOWS_1: EquipmentOption = { id: 'bows', name: 'Bows', pointsPerModel: 1 }

// --- Character mounts. The Norse rarely fight on horseback; the General and
//     Battle Standard may ride a Warhorse (+3 pts) or a monster. ---
const WARHORSE_MOUNT: MountOption = {
  id: 'mount-warhorse', name: 'Warhorse', nameEs: 'Caballo de Guerra',
  points: 3, statLine: { M: 8, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 5 },
}

const WEREWOLF_PROFILE: ProfileBlock = {
  name: 'Werewolf form', nameEs: 'Forma de Hombre Lobo',
  statLine: { M: 9, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 3, A: 1, Ld: 4 },
  specialRules: ['Frenzy', 'Blood Thirst'],
}

const units: UnitProfile[] = [
  // ===== Characters (0-50%) =====
  {
    id: 'no-general',
    name: 'General of the Norse',
    nameEs: 'General de los Nórdicos',
    role: 'character',
    pointsPerModel: 130,
    statLine: { M: 4, WS: 7, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 9 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    mounts: [WARHORSE_MOUNT],
    specialRules: [
      'The army must include a General — a great noble of the Norse, perhaps the High King himself',
      'Hand weapon; may take any combination of weapons/armour from the equipment list',
      'May ride a Warhorse (+3 pts) or a Monster',
      'Counter-charge',
      'Up to 3 magic items',
    ],
  },
  {
    id: 'no-battle-standard',
    name: 'Battle Standard Bearer (Raven Banner)',
    nameEs: 'Portaestandarte de Batalla (Estandarte del Cuervo)',
    role: 'character',
    pointsPerModel: 89,
    statLine: { M: 4, WS: 5, BS: 4, S: 4, T: 3, W: 1, I: 4, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    isBSB: true,
    max: 1,
    mounts: [WARHORSE_MOUNT],
    specialRules: [
      '0-1 — carries the Raefan (Raven Banner), the Norse army standard',
      'Hand weapon and Battle Standard; may ride a Warhorse (+3 pts) or a Monster',
      'Counter-charge',
      'Up to 1 magic item — may be a Magic Standard, turning the army banner into a Magic Standard',
    ],
  },
  {
    id: 'no-hero',
    name: 'Norse Hero',
    nameEs: 'Héroe Nórdico',
    role: 'character',
    pointsPerModel: 85,
    statLine: { M: 4, WS: 6, BS: 5, S: 4, T: 4, W: 2, I: 5, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'hero',
    specialRules: [
      'Hand weapon; usually fights on foot (may ride a Monster)',
      'Counter-charge',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'no-champion',
    name: 'Norse Champion',
    nameEs: 'Campeón Nórdico',
    role: 'character',
    pointsPerModel: 39,
    statLine: { M: 4, WS: 5, BS: 4, S: 4, T: 3, W: 1, I: 4, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    // p.24: "Any regiments of Huscarls, Thralls or Bondsmen may be led by a Champion".
    leads: ['no-huscarls', 'no-thralls', 'no-bondsmen'],
    takesRegimentKit: true,
    specialRules: [
      'Any regiment of Huscarls, Thralls or Bondsmen may be led by a Champion',
      'Always armed and equipped as the rank and file of his regiment',
      'Counter-charge',
      'Up to 1 magic item',
    ],
  },
  {
    id: 'no-dwarf-hero',
    name: 'Norse Dwarf Hero',
    nameEs: 'Héroe Enano Nórdico',
    role: 'character',
    pointsPerModel: 104,
    statLine: { M: 3, WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 10 },
    isCharacter: true,
    characterRank: 'hero',
    specialRules: [
      'Only if the army includes a unit of Norse Dwarfs',
      'Hand weapon; Norse Dwarfs may only fight on foot',
      'Dwarfs — hate all Orcs and Goblins, Elf Grudge, Dwarf movement/pursuit rules',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'no-dwarf-champion',
    name: 'Norse Dwarf Champion',
    nameEs: 'Campeón Enano Nórdico',
    role: 'character',
    pointsPerModel: 48,
    statLine: { M: 3, WS: 5, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 9 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['no-norse-dwarfs'],
    takesRegimentKit: true,
    specialRules: [
      'May lead a regiment of Norse Dwarfs; armed as the rank and file',
      'Dwarfs — hate all Orcs and Goblins, Elf Grudge, Dwarf movement/pursuit rules',
      'Up to 1 magic item',
    ],
  },
  {
    id: 'no-valkyrie-hero',
    name: 'Valkyrie Hero',
    nameEs: 'Heroína Valquiria',
    role: 'character',
    pointsPerModel: 107,
    statLine: { M: 5, WS: 6, BS: 5, S: 4, T: 4, W: 2, I: 7, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'hero',
    specialRules: [
      'Only if the army includes a unit of Valkyries (may ride a Monster)',
      'Hand weapon and shield',
      'Counter-charge; ignores all penalties for moving across terrain and obstacles',
      'Shield Parry — always saves on a roll of 6, regardless of save modifiers',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'no-valkyrie-champion',
    name: 'Valkyrie Champion',
    nameEs: 'Campeona Valquiria',
    role: 'character',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 5, BS: 4, S: 4, T: 3, W: 1, I: 6, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'champion',
    leads: ['no-valkyries'],
    takesRegimentKit: true,
    specialRules: [
      'May lead a regiment of Valkyries; armed as the rank and file',
      'Counter-charge; ignores terrain penalties; Shield Parry (always saves on a 6)',
      'Up to 1 magic item',
    ],
  },
  {
    id: 'no-shaman',
    name: 'Shaman',
    nameEs: 'Chamán',
    role: 'character',
    pointsPerModel: 61,
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 4, A: 1, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['amber', 'ice'],
    specialRules: [
      'Large smelly stick (hand weapon); casts no spells if wearing armour',
      "First spell from the Amber deck; remaining spells from the Amber or Ice decks",
      'Causes fear (immune to fear; treats terror as fear)',
      'Hatred — a Shaman in the front rank of a Norse unit makes it subject to Hatred',
      'May ride a Monster; 1 magic item',
    ],
  },
  {
    id: 'no-shaman-champion',
    name: 'Shaman Champion',
    nameEs: 'Campeón Chamán',
    role: 'character',
    pointsPerModel: 124,
    statLine: { M: 4, WS: 4, BS: 3, S: 4, T: 4, W: 2, I: 4, A: 1, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard2',
    lores: ['amber', 'ice'],
    specialRules: [
      'Level 2 wizard — Amber/Ice magic; causes fear; Hatred when leading a unit',
      'May ride a Monster; 2 magic items',
    ],
  },
  {
    // Norsca army list p.25 prints Ld 7 (the bestiary, p.19, has 8): the list wins by owner ruling, 2026-12-22.
    id: 'no-master-shaman',
    name: 'Master Shaman',
    nameEs: 'Maestro Chamán',
    role: 'character',
    pointsPerModel: 212,
    statLine: { M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 3, I: 5, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard3',
    lores: ['amber', 'ice'],
    specialRules: [
      'Level 3 wizard — Amber/Ice magic; causes fear; Hatred when leading a unit',
      'May ride a Monster; 3 magic items',
    ],
  },
  {
    id: 'no-shaman-lord',
    name: 'Shaman Lord',
    nameEs: 'Señor Chamán',
    role: 'character',
    pointsPerModel: 316,
    statLine: { M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 4, I: 6, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'wizard4',
    lores: ['amber', 'ice'],
    specialRules: [
      'Level 4 wizard — Amber/Ice magic; causes fear; Hatred when leading a unit',
      'May ride a Monster; 4 magic items',
    ],
  },

  // --- Special characters (Citadel Journal issue 8; 0-1 each) ---
  {
    id: 'no-erik-redaxe',
    name: 'Erik Redaxe, High King of the Norse',
    nameEs: 'Erik Hacha Roja, Alto Rey de los Nórdicos',
    role: 'character',
    pointsPerModel: 280, // 205 + 75 for his magic axe Battle-Troll
    statLine: { M: 4, WS: 7, BS: 6, S: 5, T: 5, W: 3, I: 6, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character — replaces the General of the Norse (0-1); cost includes his axe Battle-Troll (+75)',
      'Sword, light armour and shield; Counter-charge; may form a shield wall with Huscarls',
      'Ignore Pain — on 0 wounds he is laid down instead of removed; recovers on a D6 roll of 4+ each turn',
      'Invocation of Thor — once per game, lasting this turn and the next: missile fire reduced to short range at -1 to hit; at the start of each of those turns lightning strikes D6 S4 hits on one chosen enemy unit (only magic armour saves); enemies within 12" fear Norse warriors',
      'Fear — Erik Redaxe causes fear',
      'Up to 3 magic items, one of which is always Battle-Troll',
    ],
  },
  {
    id: 'no-keorl-thunderhand',
    name: 'Keorl Thunderhand, Dragon Slayer',
    nameEs: 'Keorl Mano de Trueno, Matadragones',
    role: 'character',
    // OLD-63, Norsca PDF 34: "130 points (+125 Dragon Slayer, +30 Thorim's Ring)".
    // The Dragon Slayer is the common Matadragones (same effect, 125).
    pointsPerModel: 130,
    fixedMagicItems: [{ id: 'mi-dragon-slayer' }, { id: 'mi-thorims-ring' }],
    statLine: { M: 4, WS: 7, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    // Norsca PDF 34 (OLD-73): "If you decide to do this, Keorl Thunderhand is the general of your army".
    mustBeGeneral: true,
    max: 1,
    specialRules: [
      "Special character — replaces the General of the Norse (0-1); Dragon Slayer sword (+125) and Thorim's Ring (+30) are fixed magic items",
      'Light armour; Counter-charge; may form a shield wall with Huscarls',
      'Beast-Slayer — always strikes first when attacking or attacked by monsters (unless ridden)',
      'Immune to any psychology test caused by monsters',
      "Up to 3 magic items, two of which are always the Dragon Slayer and Thorim's Ring",
    ],
  },
  {
    id: 'no-sturmjarl',
    name: 'Stürmjarl, Shaman Lord of Ejsgard',
    nameEs: 'Stürmjarl, Señor Chamán de Ejsgard',
    role: 'character',
    // OLD-63, Norsca PDF 32: "316 points (+100 Gift of Loki, +30 Runes)". The
    // card sheet (PDF 35) prices them at 50 and 75; the player picks which
    // (user choice, owner ruling 2026-10-26). Page prices by default: 446.
    pointsPerModel: 316,
    fixedMagicItems: [
      { id: 'mi-gift-of-loki', points: 100, pointsWithOption: 50, pointsOptionId: 'card-prices' },
      { id: 'mi-norse-runes', points: 30, pointsWithOption: 75, pointsOptionId: 'card-prices' },
    ],
    options: [
      {
        id: 'card-prices',
        name: 'Item-card prices (Gift of Loki 50, Runes 75)',
        // The two rows above carry the card prices while this is ticked (OLD-70),
        // so the option adds nothing itself: 316 + 50 + 75 = 441.
        pointsPerModel: 0,
        flat: true,
        description:
          "Stürmjarl's page (Norsca PDF 32) prices the Gift of Loki at 100 and his Runes at 30; the magic-item cards (PDF 35) print 50 and 75. Tick to use the card prices: 125 instead of 130, so 441 in all.",
        descEs:
          'La página de Stürmjarl (Norsca PDF 32) valora el Don de Loki en 100 y sus Runas en 30; las cartas de objetos mágicos (PDF 35) dicen 50 y 75. Márcalo para usar los precios de las cartas: 125 en lugar de 130, 441 en total.',
      },
    ],
    statLine: { M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 4, I: 6, A: 3, Ld: 9 },
    isCharacter: true,
    characterRank: 'wizard4',
    lores: ['dark', 'amber', 'ice'],
    max: 1,
    specialRules: [
      'Special character — Shaman Lord (0-1); Gift of Loki (+100) and Runes (+30) are fixed magic items; the item cards price them at 50 and 75',
      'Hand weapon; wears no armour (it would interfere with his spellcasting)',
      'Causes fear; Hatred when in the front rank of a Norse unit',
      'Gift of Loki — may cast Dark Magic; after each casting roll a D6: on a 1 he may do nothing until the next magic phase',
      'Runes — may re-roll a failed attempt to dispel a spell once',
      'Up to 4 magic items, two of which are always his Runes and the Gift of Loki',
    ],
  },
  {
    id: 'no-ravenswyrd',
    name: 'The Ravenswyrd',
    nameEs: 'El Ravenswyrd',
    role: 'character',
    pointsPerModel: 100,
    // OLD-43 — Norsca PDF 33 (printed p.21, the "NORSE SPECIAL CHARACTERS"
    // article). The issue reported this profile as "not located in the scan"; it
    // IS located, at PDF 33: "The Ravenswyrd  2D6  6  0  4  4  1  4  2-10  10".
    // Every other column already matched the book and is left alone; only M and
    // A were invented numbers (7 and 6) where the book prints tokens.
    // "2-10" is the artillery dice (see no-berserkers); English book, already in
    // inches, so `2D6"`.
    statLine: { WS: 6, BS: 0, S: 4, T: 4, W: 1, I: 4, Ld: 10 },
    statNotes: { M: '2D6"', A: '2-10' },
    isCharacter: true,
    max: 1,
    profiles: [
      {
        name: 'The Raven', nameEs: 'El Cuervo',
        statLine: { M: 12, BS: 0, S: 4, T: 4, W: 2, I: 5, Ld: 10 },
        specialRules: ['Small target; 4+ save vs magic attacks; immune to psychology'],
      },
    ],
    specialRules: [
      'Special character (0-1) — a warrior chosen by the Gods, always accompanied by a black raven',
      'Berserker — all Berserker rules apply (M 2D6; artillery-dice Attacks; enemies only hit him on a natural 6)',
      'Double-handed weapon; no armour; carries no magic items',
      "The Raven — while within 12\" the Ravenswyrd may ignore wounds (D6 per wound, anything but 1) reducing WS, S or T by one instead; within 4\" a 6 at the start of the turn increases WS, S or T by one",
      'If the Raven is killed the Ravenswyrd dies too',
    ],
  },

  // ===== Regiments (25%+; minimum five models unless stated) =====
  {
    id: 'no-huscarls',
    championKit: ['light-armour', 'shield'],
    name: 'Huscarls',
    nameEs: 'Huscarles',
    role: 'regiment',
    pointsPerModel: 12,
    statLine: { M: 4, WS: 5, BS: 3, S: 4, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    options: [SPEARS_1, DOUBLE_HANDED_2],
    specialRules: [
      '0-1 — the warrior elite of the Norse armies; hand weapon, light armour and shield; save 6+',
      'Counter-charge',
      'Shield Wall — +1 to armour saves while formed (+2 if the unit did not move); not while marching, charging or using double-handed weapons',
      'May carry a Magic Standard',
      'May take a War Horn instead of a musician (triple cost): the unit inflicts an extra D6 hits when it charges',
    ],
  },
  {
    id: 'no-bondsmen',
    championKit: [],
    name: 'Bondsmen',
    nameEs: 'Siervos',
    role: 'regiment',
    pointsPerModel: 7,
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    options: [SHIELDS_1, SPEARS_1, EXTRA_HAND_WEAPON_1, DOUBLE_HANDED_2],
    specialRules: [
      'The backbone of the Norse army — every noble\'s fighting men; hand weapon, no save',
      'Counter-charge',
      'May take a War Horn instead of a musician (triple cost): the unit inflicts an extra D6 hits when it charges',
    ],
  },
  {
    id: 'no-thralls',
    championKit: [],
    name: 'Thralls',
    nameEs: 'Esclavos',
    role: 'regiment',
    pointsPerModel: 4,
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 6 },
    minSize: 5,
    options: [
      { id: 'spears', name: 'Spears', pointsPerModel: 0.5 },
      { id: 'slings', name: 'Slings', pointsPerModel: 0.5 },
      { id: 'javelins', name: 'Javelins', pointsPerModel: 0.5 },
      BOWS_1,
      { id: 'shield', name: 'Shields', pointsPerModel: 0.5 },
    ],
    specialRules: [
      'Slaves and captives expected to take up arms; hand weapon, no save',
      'Usually armed with crude missile weapons — using such cowardly devices would stain a full-blooded Norseman\'s honour',
    ],
  },
  {
    id: 'no-valkyries',
    championKit: ['shield'],
    name: 'Valkyries',
    nameEs: 'Valquirias',
    role: 'regiment',
    pointsPerModel: 10,
    statLine: { M: 5, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 5, A: 1, Ld: 7 },
    minSize: 5,
    options: [DOUBLE_HANDED_2, BOWS_1],
    specialRules: [
      'Bands of shield maidens — hand weapons and shield; save 6+',
      'Counter-charge',
      'Ignore all movement penalties for terrain and obstacles',
      'Shield Parry — always save on a roll of 6, regardless of save modifiers',
    ],
  },
  {
    id: 'no-ulfwerenar',
    name: 'Ulfwerenar',
    nameEs: 'Ulfwerenar',
    role: 'regiment',
    pointsPerModel: 7,
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    profiles: [WEREWOLF_PROFILE],
    specialRules: [
      '0-1 — warpstone-tainted warriors; hand weapon, no save',
      'Counter-charge (in human form)',
      'Transformation — at the start of each turn may test Ld to change into Werewolf form for the rest of the battle (sharp claws and fangs count as two hand weapons)',
      'Werewolves are subject to Frenzy and Blood Thirst (test Ld after wiping out a unit or feed on the corpses)',
    ],
  },
  {
    id: 'no-berserkers',
    name: 'Berserkers',
    nameEs: 'Berserkers',
    role: 'regiment',
    pointsPerModel: 35,
    // OLD-43 — M and A print tokens, not numbers, and do so identically in all
    // three printings of this profile (bestiary PDF 22, the Citadel Journal 7
    // revision PDF 14, and the army list PDF 25): "2D6" and "2-10". They were
    // previously invented as M 7 and A 6.
    // "2-10" is the ARTILLERY DICE (faces 2/4/6/8/10/Misfire) — a range, not a
    // dice expression, which is exactly why a dice-shaped field would not have
    // covered this case and `statNotes` holds a free token instead.
    // Norsca is an ENGLISH book and already gives Movement in inches, so no
    // cm→inch conversion applies — hence `2D6"`.
    // NOTE: this unit's WS/T/I/Ld disagree between printings of its own row.
    // That is a separate finding, explicitly out of scope for OLD-43; the values
    // below are deliberately left untouched.
    statLine: { WS: 6, BS: 0, S: 4, T: 4, W: 1, I: 4, Ld: 10 },
    statNotes: { M: '2D6"', A: '2-10' },
    minSize: 1,
    noCommand: true,
    options: [SHIELDS_1, EXTRA_HAND_WEAPON_1, DOUBLE_HANDED_2],
    specialRules: [
      'Profile: M 2D6 / A artillery dice (2-10) — released when an enemy comes within 8" of the unit hiding them',
      'Up to two Berserkers may conceal themselves in each regiment of Huscarls, Bondsmen or Valkyrie',
      'Always strike first; enemies need a natural 6 to hit them; no attacks that round on a Misfire',
      'Immune to all psychology; cannot be broken in hand-to-hand combat',
    ],
  },
  {
    id: 'no-ulfjarls',
    name: 'Ulfjarls',
    nameEs: 'Ulfjarls',
    role: 'regiment',
    pointsPerModel: 33,
    statLine: { M: 5, WS: 6, BS: 4, S: 4, T: 4, W: 1, I: 5, A: 2, Ld: 8 },
    minSize: 1,
    noCommand: true,
    specialRules: [
      'The princes of the Ulfwerenar — may transform into were-form at will',
      'Up to two Ulfjarls may conceal themselves in each regiment of Huscarls, Ulfwerenar or Bondsmen',
      'Disguise — concealed until revealed in hand-to-hand combat; attack first in the first round',
      'Sharp fangs and claws count as two hand weapons; no save',
      'Causes fear (immune to fear; treats terror as fear)',
    ],
  },
  {
    id: 'no-hunters',
    name: 'Hunters',
    nameEs: 'Cazadores',
    role: 'regiment',
    pointsPerModel: 9,
    statLine: { M: 4, WS: 4, BS: 4, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    options: [SHIELDS_1, SPEARS_1],
    specialRules: [
      '0-1 — outcasts of the Norse clans; hand weapon and short bow, no save',
      'Special Deployment — set up after both sides have deployed, anywhere outside the enemy deployment zone and out of sight of enemy units',
      'May Skirmish',
    ],
  },
  {
    id: 'no-beastmaster-snow-trolls',
    name: 'Beastmaster Snow Trolls',
    nameEs: 'Trols de las Nieves con Bestiario',
    role: 'regiment',
    pointsPerModel: 83,
    statLine: { M: 6, WS: 3, BS: 1, S: 5, T: 4, W: 3, I: 2, A: 3, Ld: 4 },
    minSize: 1,
    maxSize: 6,
    noCommand: true,
    options: [
      { id: 'beastmaster', name: 'Beastmaster (leads the pack)', pointsPerModel: 9, flat: true },
      { id: 'beastmaster-light-armour', name: 'Light armour for the Beastmaster', pointsPerModel: 2, flat: true },
      { id: 'beastmaster-extra-hw', name: 'Additional hand weapon for the Beastmaster', pointsPerModel: 1, flat: true },
    ],
    profiles: [
      { name: 'Norse Beastmaster', nameEs: 'Bestiario Nórdico', statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 }, specialRules: ['Hand weapon and shield; save 6+'] },
    ],
    specialRules: [
      'Each Beastmaster can control 1 to 6 Snow Trolls; several Beastmasters can join to form bigger units',
      'Snow Trolls, Giant Wolves and Bears can never be mixed in the same unit',
      'Stupidity (when not in combat); Frenzy in combat (double attacks)',
      'Causes fear; Razor Sharp Claws (-3 save modifier); Regenerate wounds on a 4+',
      "The pack uses the Beastmaster's Leadership while he lives",
    ],
  },
  {
    id: 'no-beastmaster-giant-wolves',
    name: 'Beastmaster Giant Wolves',
    nameEs: 'Lobos Gigantes con Bestiario',
    role: 'regiment',
    pointsPerModel: 4,
    statLine: { M: 9, WS: 4, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 3 },
    minSize: 1,
    maxSize: 6,
    noCommand: true,
    options: [
      { id: 'beastmaster', name: 'Beastmaster (leads the pack)', pointsPerModel: 9, flat: true },
      { id: 'beastmaster-light-armour', name: 'Light armour for the Beastmaster', pointsPerModel: 2, flat: true },
      { id: 'beastmaster-extra-hw', name: 'Additional hand weapon for the Beastmaster', pointsPerModel: 1, flat: true },
    ],
    profiles: [
      { name: 'Norse Beastmaster', nameEs: 'Bestiario Nórdico', statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 }, specialRules: ['Hand weapon and shield; save 6+'] },
    ],
    specialRules: [
      'Each Beastmaster can control 1 to 6 Giant Wolves; several Beastmasters can join to form bigger units',
      'Snow Trolls, Giant Wolves and Bears can never be mixed in the same unit',
      "The pack uses the Beastmaster's Leadership while he lives",
    ],
  },
  {
    id: 'no-beastmaster-bears',
    name: 'Beastmaster Bears',
    nameEs: 'Osos con Bestiario',
    role: 'regiment',
    pointsPerModel: 30,
    statLine: { M: 4, WS: 3, BS: 0, S: 5, T: 5, W: 2, I: 3, A: 2, Ld: 6 },
    minSize: 1,
    maxSize: 6,
    noCommand: true,
    options: [
      { id: 'beastmaster', name: 'Beastmaster (leads the pack)', pointsPerModel: 9, flat: true },
      { id: 'beastmaster-light-armour', name: 'Light armour for the Beastmaster', pointsPerModel: 2, flat: true },
      { id: 'beastmaster-extra-hw', name: 'Additional hand weapon for the Beastmaster', pointsPerModel: 1, flat: true },
    ],
    profiles: [
      { name: 'Norse Beastmaster', nameEs: 'Bestiario Nórdico', statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 }, specialRules: ['Hand weapon and shield; save 6+'] },
    ],
    specialRules: [
      'Each Beastmaster can control 1 to 6 Bears; several Beastmasters can join to form bigger units',
      'Snow Trolls, Giant Wolves and Bears can never be mixed in the same unit',
      "The pack uses the Beastmaster's Leadership while he lives",
    ],
  },
  {
    id: 'no-norse-dwarfs',
    championKit: ['shield'],
    name: 'Norse Dwarfs',
    nameEs: 'Enanos Nórdicos',
    role: 'regiment',
    pointsPerModel: 9,
    statLine: { M: 3, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 9 },
    minSize: 5,
    options: [
      // Worn one or the other (Reglamento p.30).
      { id: 'light-armour', name: 'Light armour', pointsPerModel: 2, exclusiveGroup: 'armour' },
      { id: 'heavy-armour', name: 'Heavy armour', pointsPerModel: 3, exclusiveGroup: 'armour' },
      DOUBLE_HANDED_2,
      SPEARS_1,
      { id: 'crossbows', name: 'Crossbows', pointsPerModel: 2 },
    ],
    specialRules: [
      'The Dwarfs of Kraka Drak; hand weapon and shield; save 6+',
      'Dwarfs — hate all Orcs and Goblins, Elf Grudge, Dwarf movement/pursuit rules',
      'May have a magic standard; one Norse Dwarf unit may have a runic magic standard',
    ],
  },
  {
    id: 'no-ogres',
    name: 'Ogres',
    nameEs: 'Ogros',
    role: 'regiment',
    pointsPerModel: 40,
    statLine: { M: 6, WS: 3, BS: 2, S: 4, T: 5, W: 3, I: 3, A: 2, Ld: 7 },
    minSize: 5,
    options: [
      EXTRA_HAND_WEAPON_1,
      DOUBLE_HANDED_2,
      { id: 'halberd', name: 'Halberds', pointsPerModel: 2 },
      { id: 'light-armour', name: 'Light armour', pointsPerModel: 2 },
    ],
    specialRules: [
      'Ogres just like to do battle with whoever will pay them; hand weapon, no save',
      'Causes fear',
    ],
  },
  {
    id: 'no-giant',
    name: 'Giant',
    nameEs: 'Gigante',
    role: 'regiment',
    pointsPerModel: 200,
    statLine: { M: 6, WS: 3, BS: 3, S: 7, T: 6, W: 6, I: 3, A: 0, Ld: 6 }, // A: Special (Giant attack table)
    minSize: 1,
    maxSize: 1,
    noCommand: true,
    specialRules: [
      'Big and not very bright; armed with a big club made from a tree trunk',
      'Attacks: Special — full Giant rules as per the Warhammer Battle Bestiary (p.60)',
      'Causes terror; large target; no save',
    ],
  },

  // ===== Monsters (0-25%) =====
  {
    id: 'no-war-mammoth',
    name: 'War Mammoth',
    nameEs: 'Mamut de Guerra',
    role: 'monster',
    pointsPerModel: 200,
    statLine: { M: 8, WS: 3, BS: 0, S: 7, T: 6, W: 6, I: 1, A: 3, Ld: 5 },
    noCommand: true,
    profiles: [
      { name: 'Norse rider', nameEs: 'Jinete Nórdico', statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 }, specialRules: ['Spear and shield; save 6+ (5+ Mammoth)'] },
    ],
    specialRules: [
      'Causes terror; Panic Horses (horse-mounted units test terror at -1 Ld)',
      'Trample — an additional D6 S7 hits when it charges (like a chariot)',
      'Thick Skin — 5+ save; Rampage when out of combat (Ld test or 2D6" scatter move attacking anything in the way)',
      'A character may ride the War Mammoth, replacing the rider',
    ],
  },
  {
    id: 'no-war-mammoth-battle-tower',
    name: 'War Mammoth Battle Tower',
    nameEs: 'Mamut de Guerra con Torre de Batalla',
    role: 'monster',
    pointsPerModel: 280,
    statLine: { M: 5, WS: 3, BS: 0, S: 7, T: 6, W: 6, I: 1, A: 3, Ld: 5 },
    noCommand: true,
    profiles: [
      { name: 'Battle Tower', nameEs: 'Torre de Batalla', statLine: { T: 6, W: 5, I: 1 } },
      { name: 'Norse crew (x10)', nameEs: 'Dotación Nórdica (x10)', statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 }, specialRules: ['Hand weapons and shields; save 6+'] },
    ],
    options: [
      // Printed costs are per model (+2 / +1); charged here for the full crew of ten.
      { id: 'crew-double-handed', name: 'Double-handed weapons for the crew', pointsPerModel: 20, flat: true },
      { id: 'crew-spears', name: 'Spears for the crew', pointsPerModel: 10, flat: true },
      { id: 'rider-light-armour', name: 'Light armour for the rider', pointsPerModel: 2, flat: true },
    ],
    specialRules: [
      'A large fighting platform carrying a unit of ten Norsemen (movement reduced by 3", included in profile)',
      'All War Mammoth rules apply (terror, trample, thick skin 5+, rampage)',
      'Hits are randomly allocated between tower, crew, rider and Mammoth',
    ],
  },
  {
    id: 'no-dwarf-war-mammoth',
    name: 'Norse Dwarf War Mammoth (Bolt Thrower Tower)',
    nameEs: 'Mamut de Guerra Enano (Torre con Lanzavirotes)',
    role: 'monster',
    pointsPerModel: 250,
    statLine: { M: 5, WS: 3, BS: 0, S: 7, T: 6, W: 6, I: 1, A: 3, Ld: 5 },
    noCommand: true,
    profiles: [
      { name: 'Bolt Thrower Tower', nameEs: 'Torre con Lanzavirotes', statLine: { T: 7, W: 5, I: 1 } },
      { name: 'Norse Dwarf crew (x3) + rider', nameEs: 'Dotación Enana (x3) + jinete', statLine: { M: 3, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 9 }, specialRules: ['Hand weapons and shields; save 6+'] },
    ],
    options: [
      // Printed cost is per model (+2); charged here for the full crew of three.
      { id: 'crew-light-armour', name: 'Light armour for the Dwarf crew', pointsPerModel: 6, flat: true },
      { id: 'rider-light-armour', name: 'Light armour for the rider', pointsPerModel: 2, flat: true },
    ],
    specialRules: [
      'Battle tower with a Bolt Thrower (range 48", S5 -1 per rank, D4 wounds, no saves) crewed by three Norse Dwarfs',
      'All War Mammoth rules apply (terror, trample, thick skin 5+, rampage); movement already reduced for the tower',
    ],
  },
  {
    id: 'no-dragon',
    name: 'Dragon',
    nameEs: 'Dragón',
    role: 'monster',
    pointsPerModel: 450,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Breath weapon', 'Large target'],
  },
  {
    id: 'no-great-dragon',
    name: 'Great Dragon',
    nameEs: 'Gran Dragón',
    role: 'monster',
    pointsPerModel: 600,
    statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Breath weapon', 'Large target'],
  },
  {
    id: 'no-emperor-dragon',
    name: 'Emperor Dragon',
    nameEs: 'Dragón Emperador',
    role: 'monster',
    pointsPerModel: 750,
    statLine: { M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Breath weapon', 'Large target'],
  },
  {
    id: 'no-chimera',
    name: 'Chimera',
    nameEs: 'Quimera',
    role: 'monster',
    pointsPerModel: 250,
    statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Breath weapon'],
  },
  {
    id: 'no-cockatrice',
    name: 'Cockatrice',
    nameEs: 'Cocatriz',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    noCommand: true,
    specialRules: ['Flies', 'Causes fear', 'Petrifying gaze'],
  },
  {
    id: 'no-gigantic-spider',
    name: 'Gigantic Spider',
    nameEs: 'Araña Gigantesca',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    noCommand: true,
    specialRules: ['Causes fear', 'Poisoned attacks'],
  },
  {
    id: 'no-griffon',
    name: 'Griffon',
    nameEs: 'Grifo',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Large target'],
  },
  {
    id: 'no-hippogriff',
    name: 'Hippogriff',
    nameEs: 'Hipogrifo',
    role: 'monster',
    pointsPerModel: 145,
    statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Large target'],
  },
  {
    id: 'no-hydra',
    name: 'Hydra',
    nameEs: 'Hidra',
    role: 'monster',
    pointsPerModel: 225,
    statLine: { M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 },
    noCommand: true,
    specialRules: ['Causes terror', 'Breath weapon', 'Large target'],
  },
  {
    id: 'no-manticore',
    name: 'Manticore',
    nameEs: 'Mantícora',
    role: 'monster',
    pointsPerModel: 200,
    statLine: { M: 6, WS: 5, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
    noCommand: true,
    specialRules: ['Flies', 'Causes terror', 'Large target'],
  },
  {
    id: 'no-wyvern',
    name: 'Wyvern',
    nameEs: 'Guiverno',
    role: 'monster',
    pointsPerModel: 180,
    statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
    noCommand: true,
    // Same creature as the O&G Winged Serpent (identical profile). Wyverns are
    // large scaled reptiles with a 5+ scaly-skin armour save (Battle Bestiary
    // p.85; see FAQ). 'Flies' matches the Norse-file convention for flyers.
    specialRules: ['Flies', 'Causes terror', 'Large target', 'Tail sting (poison)', 'Scaly skin (5+ save)'],
  },
  {
    id: 'no-giant-scorpion',
    name: 'Giant Scorpion',
    nameEs: 'Escorpión Gigante',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 }, // as printed (repeats the Wyvern line — a Journal typo)
    noCommand: true,
    specialRules: ['Causes fear', 'Poisoned sting'],
  },
  {
    id: 'no-dire-wolf',
    name: 'Dire Wolf',
    nameEs: 'Lobo Terrible',
    role: 'monster',
    pointsPerModel: 95,
    statLine: { M: 10, WS: 5, BS: 0, S: 4, T: 4, W: 3, I: 7, A: 3, Ld: 6 }, // S 4/5 and A 3/4 on the Ferocious Charge
    noCommand: true,
    specialRules: [
      'Causes fear',
      'Ferocious Charge — +1 Attack and Strength 5 in the turn it charges into hand-to-hand combat',
      'Death Frenzy — when killed, every model in base contact suffers a S4 hit on a D6 roll of 4+ (-1 save)',
      'Large enough to be ridden by a full grown man',
    ],
  },
  {
    id: 'no-swarm',
    name: 'Swarm',
    nameEs: 'Enjambre',
    role: 'monster',
    pointsPerModel: 100,
    statLine: { M: 4, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    noCommand: true,
    specialRules: [
      'Per base — rats, frogs, lizards, bats, serpents, insects/spiders or scorpions',
      'Fights as a swarm, as described in the Rule Book',
    ],
  },
]

export const NORSE: Army = {
  id: 'norse',
  name: 'Norse',
  nameEs: 'Nórdicos',
  // Journal issue 7 army selection chart: Characters 0-50%, Regiments 25%+,
  // Monsters 0-25%. The Norse have no war machines and may take no allies.
  composition: {
    maxCharactersPct: 50,
    minRegimentsPct: 25,
    maxWarMachinesPct: 0,
    maxMonstersPct: 25,
    requiresGeneral: true,
  },
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    ratioCaps: [
      {
        unitId: 'no-berserkers',
        labelEn: 'Up to two Berserkers per regiment of Huscarls, Bondsmen or Valkyries',
        labelEs: 'Hasta dos Berserkers por regimiento de Huscarles, Siervos o Valquirias',
        countModels: true,
        perUnit: { ids: ['no-huscarls', 'no-bondsmen', 'no-valkyries'], multiplier: 2 },
      },
      {
        unitId: 'no-ulfjarls',
        labelEn: 'Up to two Ulfjarls per regiment of Huscarls, Ulfwerenar or Bondsmen',
        labelEs: 'Hasta dos Ulfjarls por regimiento de Huscarles, Ulfwerenar o Siervos',
        countModels: true,
        perUnit: { ids: ['no-huscarls', 'no-ulfwerenar', 'no-bondsmen'], multiplier: 2 },
      },
    ],
    dependencies: [
      {
        unitId: 'no-dwarf-hero',
        requiresAnyOf: ['no-norse-dwarfs'],
        labelEn: 'Norse Dwarf Heroes require a unit of Norse Dwarfs',
        labelEs: 'Los Héroes Enanos Nórdicos requieren una unidad de Enanos Nórdicos',
      },
      {
        unitId: 'no-valkyrie-hero',
        requiresAnyOf: ['no-valkyries'],
        labelEn: 'Valkyrie Heroes require a unit of Valkyries',
        labelEs: 'Las Heroínas Valquirias requieren una unidad de Valquirias',
      },
      {
        unitId: 'no-dwarf-war-mammoth',
        requiresAnyOf: ['no-norse-dwarfs'],
        labelEn: 'The Norse Dwarf War Mammoth belongs to the Dwarfs of Kraka Drak',
        labelEs: 'El Mamut de Guerra Enano pertenece a los Enanos de Kraka Drak',
      },
    ],
  },
}
