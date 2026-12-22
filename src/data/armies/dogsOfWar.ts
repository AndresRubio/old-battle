import type { Army, EquipmentOption, FixedExtra, MountOption, ProfileBlock, UnitProfile } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// Dogs of War — data transcribed from the official Dogs of War army list
// (1998, by Nigel Stillman with Rick Priestley & Tuomas Pirinen),
// the 5th-edition supplement. Points, profiles, equipment costs and 0-1 limits
// are taken directly from the army list (pp. 28-29 generic characters), the
// Regiments of Renown (pp. 30-59) and the Special Characters (pp. 60-67).
//
// NOTE: this book is in English and gives Movement already in inches, so the M
// values here are exactly as printed. Stat columns in the book are
// M / WS / BS / S / T / W / I / A / Ld.
//
// Regiments of Renown are 0-1 named units (max:1) that come with fixed command
// (noCommand:true). Special mercenary characters are 0-1 (max:1) and replace the
// generic Mercenary General / Paymaster / Hireling Wizard as noted in the book.
//
// Army selection (p.26-27): 0-35% characters / 65%+ Regiments of Renown,
// encoded in the inline `composition` object below.

// --- Generic character options (per-model costs, pp.28-29). ---
const LANCE_2: EquipmentOption = { id: 'lance', name: 'Lance', pointsPerModel: 2 }
const PISTOL_2: EquipmentOption = { id: 'pistol', name: 'Pistol', pointsPerModel: 2 }

// --- Character mounts (pp.28-29). Mercenary Heroes/Hireling Wizards ride a
//     Warhorse (included in the base cost = 0 pts) and may upgrade it to a
//     Barded Warhorse for +4 pts. Barding only improves the save, so both share
//     the generic warhorse statline. ---
const WARHORSE_STATS = { M: 8, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 5 } as const
const WARHORSE_MOUNT: MountOption = {
  id: 'mount-warhorse', name: 'Warhorse', nameEs: 'Caballo de Guerra',
  points: 0, statLine: { ...WARHORSE_STATS },
}
const BARDED_WARHORSE_MOUNT: MountOption = {
  id: 'mount-barded-warhorse', name: 'Barded Warhorse', nameEs: 'Caballo de Guerra con Barda',
  points: 4, statLine: { ...WARHORSE_STATS },
  specialRules: ['Barding (better armour save)'],
}
const HERO_MOUNTS: MountOption[] = [WARHORSE_MOUNT, BARDED_WARHORSE_MOUNT]

// --- Fixed (non-selectable) mounts parsed from the special-character rule text.
//     Display-only: the cost is already baked into the model's points. ---
const FIXED_WARHORSE_PROFILE: ProfileBlock = {
  name: 'Warhorse', nameEs: 'Caballo de Guerra', statLine: { ...WARHORSE_STATS },
}
const FIXED_BARDED_WARHORSE_PROFILE: ProfileBlock = {
  name: 'Barded Warhorse', nameEs: 'Caballo de Guerra con Barda',
  statLine: { ...WARHORSE_STATS }, specialRules: ['Barding (better armour save)'],
}
const DEATHFANG_PROFILE: ProfileBlock = {
  name: 'Deathfang (Great Green Dragon)', nameEs: 'Colmillo de la Muerte (Gran Dragón Verde)',
  statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 5, A: 8, Ld: 8 },
  specialRules: ['Flying', 'Causes terror', 'Large target', 'Dragon breath weapon'],
}

// Hireling Wizard level upgrades — costs cumulative from L1 base (p.29):
// L1=59, L2=121 (delta +62), L3=193 (delta +134 from L1), L4=290 (delta +231 from L1).
//
// OLD-37 — each level has its OWN profile in the p.29 table (English book, M
// already in inches):
//   Wizard           4 3 3 3 4 1 4 1 7   (the unit's base statLine)
//   Wizard Champion  4 3 3 4 4 2 4 1 7
//   Master Wizard    4 3 3 4 4 3 5 2 7
//   Wizard Lord      4 3 3 4 4 4 6 3 8
const DOW_WIZARD_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Champion (Level 2)', pointsPerModel: 62, magicItemSlotsDelta: 1, statLine: { M: 4, WS: 3, BS: 3, S: 4, T: 4, W: 2, I: 4, A: 1, Ld: 7 } },
  { id: 'wizard-l3', name: 'Master Wizard (Level 3)', pointsPerModel: 134, magicItemSlotsDelta: 2, statLine: { M: 4, WS: 3, BS: 3, S: 4, T: 4, W: 3, I: 5, A: 2, Ld: 7 } },
  { id: 'wizard-l4', name: 'Wizard Lord (Level 4)', pointsPerModel: 231, magicItemSlotsDelta: 3, statLine: { M: 4, WS: 3, BS: 3, S: 4, T: 4, W: 4, I: 6, A: 3, Ld: 8 } },
]

// --- Regiments of Renown: "X and 4 troopers cost a total of N points. This is the
//     minimum unit you can hire", then so much per extra model (pp.31-59). The size
//     counts all five at the trooper's rate; what the captain and any command models
//     cost beyond that is a fixed extra, so five models come to the printed total. ---
const captainExtra = (minimumTotal: number, perModel: number, withCommand = true): FixedExtra[] => [{
  id: 'captain',
  name: withCommand ? 'Captain and command group' : 'Captain',
  nameEs: withCommand ? 'Capitán y grupo de mando' : 'Capitán',
  points: minimumTotal - 5 * perModel,
}]

const units: UnitProfile[] = [
  // ===== Characters (0-35%) =====

  // --- Generic mercenary characters ---
  {
    id: 'dow-general',
    name: 'Mercenary General',
    nameEs: 'General Mercenario',
    role: 'character',
    pointsPerModel: 121,
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    options: [LANCE_2, PISTOL_2],
    profiles: [FIXED_BARDED_WARHORSE_PROFILE],
    specialRules: [
      'Sword, heavy armour & shield; rides a barded warhorse (2+ save mounted, 4+ on foot)',
      'May take a lance +2 pts and/or a pistol +2 pts',
      'May dismount and fight on foot (-7 pts)',
      'Up to 3 magic items',
    ],
  },
  {
    id: 'dow-paymaster',
    name: 'Paymaster',
    nameEs: 'Pagador',
    role: 'character',
    pointsPerModel: 125,
    statLine: { M: 4, WS: 5, BS: 5, S: 4, T: 4, W: 2, I: 5, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    max: 1,
    // Mercenarios printed p.28 (OLD-71): Money Lender "+25 points"; "between 5 and 20
    // bodyguards ... Each bodyguard costs 12 points"; shields "+1 point per model"; a standard
    // bearer and/or musician "each costing double the points of a normal trooper" (2 x 12).
    // Owner decision: they count toward Characters, on Mydas's pattern (p.64-65).
    options: [
      { id: 'money-lender', name: 'Money Lender', pointsPerModel: 25, flat: true },
      { id: 'bodyguard', name: 'Bodyguard (5 models)', pointsPerModel: 60, flat: true },
      { id: 'extra-bodyguards', name: 'Extra bodyguards', pointsPerModel: 12, counted: true, maxCount: 15, requiresOptionId: 'bodyguard' },
      { id: 'bodyguard-shields', name: 'Bodyguard shields', pointsPerModel: 1, counted: true, maxCount: 20, requiresOptionId: 'bodyguard' },
      // OLD-73: "double the points of a normal trooper", a trooper being 12 (+1 shielded): 24 or 26.
      { id: 'bodyguard-standard', name: 'Bodyguard standard bearer', pointsPerModel: 0, flat: true, requiresOptionId: 'bodyguard', timesTrooperCost: { multiplier: 2, points: 12, withOptionId: 'bodyguard-shields' } },
      { id: 'bodyguard-musician', name: 'Bodyguard musician', pointsPerModel: 0, flat: true, requiresOptionId: 'bodyguard', timesTrooperCost: { multiplier: 2, points: 12, withOptionId: 'bodyguard-shields' } },
    ],
    specialRules: [
      '0-1 — carries the army pay chest (functions as the army battle standard)',
      'Re-roll failed Break tests within 12" of the pay chest; +1 combat resolution while in h-t-h',
      'Sword/mace, heavy armour & shield (4+ save)',
      'May take a Money Lender (+25 pts) and 5-20 Bodyguards (12 pts each, halberd & light armour; shields +1 pt each)',
      'Up to 1 magic item (may be a magic standard mounted on the pay chest)',
    ],
  },
  {
    id: 'dow-hero',
    name: 'Mercenary Hero',
    nameEs: 'Héroe Mercenario',
    role: 'character',
    pointsPerModel: 68,
    statLine: { M: 4, WS: 5, BS: 5, S: 4, T: 4, W: 2, I: 5, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'hero',
    options: [],
    mounts: HERO_MOUNTS,
    specialRules: [
      'Sword/mace & hand weapon; rides a warhorse (may upgrade to a barded warhorse +4)',
      'May take: add. hand weapon +1, lance +2, halberd +2 (dismounted), spear +1, double-handed weapon +2',
      'May take: bow +2, crossbow +3, pistol +2; shield +1, light armour +2 or heavy armour +3',
      'May dismount and fight on foot (-3 pts)',
      'Up to 2 magic items',
    ],
  },
  {
    id: 'dow-wizard',
    name: 'Hireling Wizard',
    nameEs: 'Mago Mercenario',
    role: 'character',
    pointsPerModel: 59,
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 4, W: 1, I: 4, A: 1, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard1',
    lores: ['battle'],
    options: DOW_WIZARD_LEVELS,
    mounts: HERO_MOUNTS,
    specialRules: [
      'Wizard (Battle Magic) — 1 spell per level; 1 magic item per magic level',
      'Sword/mace; rides a warhorse (may upgrade to a barded warhorse +4)',
      'May not wear armour (barding for mount only)',
      'May dismount and fight on foot (-3 pts)',
    ],
  },

  // --- Special mercenary characters (0-1 each; fixed equipment & magic items) ---
  {
    id: 'dow-borgio',
    name: 'Borgio the Besieger',
    nameEs: 'Borgio el Sitiador',
    role: 'character',
    pointsPerModel: 173,
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    profiles: [FIXED_BARDED_WARHORSE_PROFILE],
    specialRules: [
      'Special character — replaces the Mercenary General (0-1)',
      'Mace, lance, heavy armour & shield; rides a barded warhorse',
      'Difficult to Slay — 4+ special save against losing his last wound',
      'Fixed magic items: Monstrous Mask Helm (causes fear), Mace of Might, Armour of Brazen Bronze',
    ],
  },
  {
    id: 'dow-leonardo',
    name: 'Leonardo da Miragliano',
    nameEs: 'Leonardo da Miragliano',
    role: 'character',
    pointsPerModel: 200,
    statLine: { M: 4, WS: 5, BS: 5, S: 4, T: 4, W: 3, I: 5, A: 3, Ld: 9 },
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    max: 1,
    profiles: [FIXED_WARHORSE_PROFILE],
    specialRules: [
      'Special character — a Genius (not a general; cannot lead the army; casts no spells)',
      'Sword; rides a warhorse',
      'Genius — before battle choose one: Artillery Accuracy, Crossbow Accuracy or Battle Strategy',
      'Fixed Scientific Items (not magic items): Sphere of Alchemy, Prism of Power, Compass of Meteoric Silver',
    ],
  },
  {
    id: 'dow-lucrezzia',
    name: 'Lucrezzia Belladonna',
    nameEs: 'Lucrezzia Belladonna',
    role: 'character',
    pointsPerModel: 358,
    statLine: { M: 4, WS: 3, BS: 3, S: 4, T: 4, W: 3, I: 5, A: 2, Ld: 7 },
    isCharacter: true,
    characterRank: 'wizard3',
    lores: ['battle'],
    canBeGeneral: false,
    max: 1,
    profiles: [FIXED_WARHORSE_PROFILE],
    specialRules: [
      'Special character — Hireling Sorceress; replaces the Hireling Wizard (0-1)',
      'Sword; rides a warhorse; 3 Battle Magic spells',
      'Stunning Beauty — any friendly fleeing unit within 6" of her at the start of her turn rallies immediately',
      'Fixed Poisonous Items: Phial of Poison, Poisoned Stiletto, Potion of Pavona',
    ],
  },
  {
    id: 'dow-mydas',
    name: 'Mydas the Mean',
    nameEs: 'Mydas el Mezquino',
    role: 'character',
    pointsPerModel: 210,
    // OLD-63, p.64-65: "between 5 and 20 bodyguards ... Each extra bodyguard after
    // the first five costs 12 points. The bodyguard may include a standard bearer
    // and musician at double the points cost of a normal trooper" (2 x 12 = 24).
    options: [
      { id: 'extra-bodyguards', name: 'Extra bodyguards', pointsPerModel: 12, counted: true, maxCount: 15 },
      { id: 'bodyguard-standard', name: 'Bodyguard standard bearer', pointsPerModel: 24, flat: true },
      { id: 'bodyguard-musician', name: 'Bodyguard musician', pointsPerModel: 24, flat: true },
    ],
    statLine: { M: 4, WS: 5, BS: 5, S: 4, T: 4, W: 2, I: 5, A: 3, Ld: 8 },
    isCharacter: true,
    characterRank: 'champion',
    // Mercenarios p.65 (OLD-69): the Treasure Map is his one item and no other may be given;
    // the map is inside the 210 and is not a pool card.
    magicItemSlots: 0,
    allowedMagicItems: [],
    canBeBSB: true,
    max: 1,
    specialRules: [
      'Special character — replaces the Paymaster (0-1)',
      '210 pts includes Sheikh Yadosh the Money Lender and 5 Bodyguards',
      'Mace, heavy armour & shield (4+ save); guards the pay chest',
      "Mydas's Promise — roll D6 before battle for an army-wide bonus",
      'Fixed magic item: Treasure Map (no additional magic items)',
    ],
  },
  {
    id: 'dow-lorenzo',
    name: 'Lorenzo Lupo',
    nameEs: 'Lorenzo Lupo',
    role: 'character',
    pointsPerModel: 225,
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character — replaces the Mercenary General (0-1); fights on foot',
      'Sword, heavy armour & shield',
      'Fights on Foot — Tilean infantry he accompanies adds +1 combat resolution while he is in the front rank',
      'Mighty Athlete — roll D6 before battle: 1-2 +1 T, 3-4 +1 A, 5-6 +1 S',
      'Fixed magic items: Sword of Lucan, Ring of Luccina, Shield of Myrmidia',
    ],
  },
  {
    id: 'dow-marco-colombo',
    name: 'Marco Colombo',
    nameEs: 'Marco Colombo',
    role: 'character',
    pointsPerModel: 176,
    statLine: { M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 3, I: 6, A: 4, Ld: 10 },
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    profiles: [FIXED_WARHORSE_PROFILE],
    specialRules: [
      'Special character — Merchant Prince; replaces the Mercenary General (0-1)',
      'Sword, lance, light armour, crossbow & shield; rides a warhorse',
      'May be hired as an independent character by any army that includes at least one Tilean Regiment of Renown',
      'Crossbow Hunter — may move and shoot the crossbow from the saddle',
      'Fixed magic items: Gem of Lustria (ward), Gourd of Lustrian Wine, Scroll of Araby',
      "Navigator's Telescope (special rule, not a magic item)",
    ],
  },

  // ===== Regiments of Renown (0-1 each; come with fixed command) =====
  {
    id: 'dow-golgfag',
    name: "Golgfag's Mercenary Ogres",
    nameEs: 'Ogros Mercenarios de Golgfag',
    role: 'regiment',
    pointsPerModel: 44,
    // Price p.31.
    fixedExtras: captainExtra(500, 44),
    statLine: { M: 6, WS: 3, BS: 2, S: 4, T: 5, W: 3, I: 3, A: 2, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Golgfag + 4 Ogres incl. Skaff (standard bearer) & horn blower = 500 pts minimum',
      'Additional Ogre +44 pts each',
      'Armoured coat (5+ save); two hand weapons',
      'Causes fear',
      'Golgfag (M6 WS6 BS2 S5 T6 W6 I5 A5 Ld9): massive cleaver & spiked club',
    ],
  },
  {
    id: 'dow-braganza',
    name: "Braganza's Besiegers",
    nameEs: 'Los Sitiadores de Braganza',
    role: 'regiment',
    pointsPerModel: 13,
    // Price p.33.
    fixedExtras: captainExtra(151, 13),
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Braganza + 4 Besiegers incl. standard bearer & musician = 151 pts minimum',
      'Additional Besieger +13 pts each',
      'Sword, crossbow, heavy armour & pavise (5+ save; 3+ vs shooting with pavise)',
      'Pavise — crossbowmen prop up pavise to gain 3+ save against shooting',
      'Braganza (M4 WS5 BS5 S4 T4 W2 I5 A3 Ld8)',
    ],
  },
  {
    id: 'dow-long-drong',
    name: "Long Drong Slayer's Pirates",
    nameEs: 'Los Piratas Matadores de Long Drong',
    role: 'regiment',
    pointsPerModel: 13,
    // Price p.35.
    fixedExtras: captainExtra(263, 13),
    statLine: { M: 3, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 9 },
    minSize: 5,
    maxSize: 20,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Long Drong + 4 Dwarf pirates incl. standard bearer & drummer = 263 pts minimum',
      'Additional Dwarf pirate +13 pts each (max 20 models)',
      'Hand weapons (cutlass) & loads of pistols; no armour save',
      'Festooned with Pistols — +1 Attack (two weapons); all attacks count as Strength 4 pistol shots; never need to reload',
      'Immune to psychology & Break tests; still hate Greenskins',
      'Dwarf Rum — enemies in close combat suffer -1 to hit; unit may not deploy within 3" of any other friendly unit',
      'Long Drong (M3 WS6 BS5 S4 T5 W2 I4 A3+1 Ld10)',
    ],
  },
  {
    id: 'dow-voland',
    name: "Voland's Venators",
    nameEs: 'Los Venadores de Voland',
    role: 'regiment',
    pointsPerModel: 35,
    // Price p.37.
    fixedExtras: captainExtra(215, 35),
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    mount: FIXED_BARDED_WARHORSE_PROFILE,
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Voland + 4 Venators incl. standard bearer & musician = 215 pts minimum',
      'Additional Venator +35 pts each',
      'Sword, lance, heavy armour, shield & barded warhorse (2+ save)',
      'Voland (M4 WS5 BS5 S4 T4 W2 I5 A3 Ld8)',
    ],
  },
  {
    id: 'dow-pirazzo',
    name: "Pirazzo's Lost Legion",
    nameEs: 'La Legión Perdida de Pirazzo',
    role: 'regiment',
    pointsPerModel: 10,
    // Price p.39.
    fixedExtras: captainExtra(96, 10),
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Pirazzo + 4 troopers incl. standard bearer & musician = 96 pts minimum',
      'Additional trooper +10 pts each',
      'Choose before battle: ALL armed with sword, crossbow & light armour (6+ save); OR ALL with sword, pike & heavy armour (5+ save)',
      'Pike (fights in 4 ranks) — when pike armed; Pirazzo always in heavy armour & sword (5+ save)',
      'Pirazzo (M4 WS4 BS4 S4 T3 W1 I4 A2 Ld8)',
    ],
  },
  {
    id: 'dow-al-muktar',
    name: "Al Muktar's Desert Dogs",
    nameEs: 'Los Perros del Desierto de Al Muktar',
    role: 'regiment',
    pointsPerModel: 12,
    // Price p.41.
    fixedExtras: captainExtra(212, 12),
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Al Muktar, Sheikh Shufti, Ibn (standard bearer) & horn blower + 1 rider = 212 pts minimum',
      'Additional rider +12 pts each; all ride horses',
      'Massive scimitars, moon-shaped shield (5+ save); no armour',
      'Al Muktar (M4 WS5 BS5 S4 T4 W2 I5 A3 Ld9)',
      'Sheikh Shufti (M4 WS4 BS4 S4 T3 W2 I4 A2 Ld8): carries Scimitar of Dakisir (+1 S; +2 S on the charge)',
      "Ibn carries the Black Banner of the Muktarhin (Al Muktar's wounds count double for combat resolution)",
    ],
  },
  {
    id: 'dow-asarnil',
    name: 'Asarnil the Dragonlord',
    nameEs: 'Asarnil el Señor de los Dragones',
    role: 'monster',
    pointsPerModel: 750,
    statLine: { M: 5, WS: 6, BS: 6, S: 4, T: 4, W: 2, I: 8, A: 3, Ld: 9 },
    max: 1,
    profiles: [DEATHFANG_PROFILE],
    specialRules: [
      'Regiment of Renown (0-1) — Asarnil + Deathfang = 750 pts total',
      'Asarnil: heavy ithilmar armour, sword & lance (4+ save); rides Deathfang the Great Green Dragon',
      'Amulet of Dragonheart — enemies in base contact with Asarnil have WS reduced to 1',
      'Deathfang (M6 WS7 BS0 S7 T7 W8 I5 A8 Ld8): Great Green Dragon — flies, causes terror, fire breath, large target',
      'Dragon Tamer — Elven empathy causes opposing Dragons to take a Leadership test before attacking',
      'For hire by High Elves, Wood Elves, Dwarfs, Bretonnians, the Empire, Lizardmen and Dogs of War only',
    ],
  },
  {
    id: 'dow-leopold',
    name: "Leopold's Leopard Company",
    nameEs: 'La Compañía del Leopardo de Leopold',
    role: 'regiment',
    pointsPerModel: 10,
    // Price p.45.
    fixedExtras: captainExtra(130, 10),
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Leopold + 4 pikemen incl. standard bearer & musician = 130 pts minimum',
      'Additional pikeman +10 pts each',
      'Heavy armour & long pikes (5+ save)',
      'Pike (fights in 4 ranks) — strikes first in first round regardless of Initiative',
      'Leopold di Lucci (M4 WS5 BS5 S4 T4 W2 I5 A3 Ld8)',
    ],
  },
  {
    id: 'dow-bronzino',
    name: "Bronzino's Galloper Guns",
    nameEs: 'Las Cañones al Galope de Bronzino',
    role: 'warmachine',
    pointsPerModel: 169,
    statLine: { M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 2, I: 5, A: 3, Ld: 8 },
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Bronzino + 1 galloper gun team = 169 pts minimum',
      'Additional galloper gun team +100 pts each (max 3 gun teams)',
      'Galloper gun: cannon, range 24", Strength 5, D3 wounds, no armour save; rapid movement (move 8" and fire, may not march)',
      'Bronzino (M4 WS5 BS4 S4 T4 W2 I5 A3 Ld8): sword, heavy armour, rides a warhorse (4+ save)',
      'Gun crew: light armour (6+ save)',
    ],
  },
  {
    id: 'dow-marksmen',
    name: 'Marksmen of Miragliano',
    nameEs: 'Tiradores de Miragliano',
    role: 'regiment',
    pointsPerModel: 11,
    // Price p.49.
    fixedExtras: captainExtra(136, 11),
    statLine: { M: 4, WS: 3, BS: 4, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Maximilian Damark + 4 Marksmen incl. standard bearer & musician = 136 pts minimum',
      'Additional Marksman +11 pts each',
      'Sword, light armour & crossbow (6+ save)',
      'Skirmishers',
      'Maximilian Damark (M4 WS5 BS5 S4 T4 W2 I5 A3 Ld8)',
    ],
  },
  {
    id: 'dow-beorg',
    name: 'Beorg Bearstruck & the Bearmen of Urslo',
    nameEs: 'Beorg el Oso y los Hombres Oso de Urslo',
    role: 'regiment',
    pointsPerModel: 11,
    // Price p.51.
    fixedExtras: captainExtra(231, 11),
    statLine: { M: 4, WS: 4, BS: 3, S: 4, T: 3, W: 1, I: 4, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Beorg + 4 Bearmen incl. Oerl the Young (standard bearer) & horn blower = 231 pts minimum',
      'Additional Bearman +11 pts each',
      'Axes, shields, horned helmets, light chainmail (5+ save)',
      'Beorg Bearstruck (M4 WS5 BS0 S6 T5 W3 I5 A4 Ld9): were-bear — fights with claws & teeth (no armour save)',
      'Bear Fang Talisman — Beorg has a 4+ ward save (not modified by Strength; not cancelled by armour-negating attacks)',
      'Bear Banner — whole unit +1 to hit in the first round of each hand-to-hand combat',
      'For hire by any army except High Elves (Chaos taint)',
    ],
  },
  {
    id: 'dow-vespero',
    name: "Vespero's Vendetta",
    nameEs: 'La Vendetta de Vespero',
    role: 'regiment',
    pointsPerModel: 9,
    // Price p.53.
    fixedExtras: captainExtra(115, 9, false),
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 4, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Vespero + 4 duellists = 115 pts (no standard bearer or musician)',
      'Additional duellist +9 pts each',
      'Two hand weapons (sword & dagger); cloak counts as a shield in hand-to-hand (6+ save)',
      'Skirmishers',
      'Cloak & Dagger — count as shielded AND using two hand weapons simultaneously',
      'Grimacing Death Mask — Vespero\'s hand-to-hand opponents always lose their first attack each round',
      'Vespero (M4 WS6 BS5 S4 T4 W2 I6 A3 Ld8)',
    ],
  },
  {
    id: 'dow-alcatani',
    name: 'The Alcatani Fellowship',
    nameEs: 'La Hermandad Alcatani',
    role: 'regiment',
    pointsPerModel: 9,
    // Price p.55.
    fixedExtras: captainExtra(90, 9),
    statLine: { M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Roderigo Delmonte + 4 pikemen incl. standard bearer & musician = 90 pts minimum',
      'Additional pikeman +9 pts each',
      'Long pikes & light armour (6+ save)',
      'Pike (fights in 4 ranks) — strikes first in first round regardless of Initiative',
      'Roderigo Delmonte (M4 WS3 BS3 S3 T3 W2 I3 A2 Ld8)',
    ],
  },
  {
    id: 'dow-ricco',
    name: "Ricco's Republican Guard",
    nameEs: 'La Guardia Republicana de Ricco',
    role: 'regiment',
    pointsPerModel: 12,
    // Price p.57.
    fixedExtras: captainExtra(141, 12),
    statLine: { M: 4, WS: 4, BS: 3, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 8 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      "Regiment of Renown (0-1) — 'Ragged' Ricco + 4 pikemen incl. standard bearer & musician = 141 pts minimum",
      'Additional pikeman +12 pts each',
      'Very ornate heavy armour & long pikes (5+ save)',
      'Pike (fights in 4 ranks) — strikes first in first round regardless of Initiative',
      "Ricco (M4 WS5 BS5 S4 T4 W2 I5 A3 Ld9)",
    ],
  },
  {
    id: 'dow-birdmen',
    name: 'The Birdmen of Catrazza',
    nameEs: 'Los Hombres Pájaro de Catrazza',
    role: 'regiment',
    pointsPerModel: 20,
    // Price p.59.
    fixedExtras: captainExtra(170, 20, false),
    statLine: { M: 4, WS: 4, BS: 4, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 7 },
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Regiment of Renown (0-1) — Daddallo + 4 Birdmen = 170 pts (no standard bearer or musician)',
      'Additional Birdman +20 pts each',
      'Two hand weapons & crossbows; no armour save',
      'Skirmishers; May fly',
      'Shoot on the Wing — may shoot crossbows while flying with no move penalty (cannot shoot on foot)',
      'Shoot at High Flyers — when flying high, may shoot at enemy flyers also flying high (-1 to hit)',
      'Daddallo (M4 WS5 BS5 S4 T3 W2 I5 A2 Ld8)',
    ],
  },
]

export const DOGS_OF_WAR: Army = {
  id: 'dogs-of-war',
  name: 'Dogs of War',
  nameEs: 'Mercenarios',
  // book p.27: characters 0-35%, Regiments of Renown 65%+ (war-machines kept at 25 because some Regiments of Renown field guns)
  composition: { maxCharactersPct: 35, minRegimentsPct: 65, maxWarMachinesPct: 25, maxMonstersPct: 25, requiresGeneral: true },
  units,
  magicItems: COMMON_MAGIC_ITEMS,
}
