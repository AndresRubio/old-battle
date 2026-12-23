import type { Army, EquipmentOption, ProfileBlock, StatLine, UnitProfile } from '../types'
import { STANDARD_5E_COMPOSITION } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// The Dwarfs — data transcribed from the official Dwarfs army list
// (1995, by Rick Priestley & Nigel Stillman), the 4th/5th-edition
// army book. Points, profiles, equipment costs and 0-1 limits are taken directly
// from the book's army list (pp. 80-96): Personajes pp.83-84, Regimientos pp.85-87,
// Máquinas de Guerra pp.88-89, Monstruos p.89, Personajes Especiales pp.90-96.
// Equipment costs from the "Valores en Puntos del Equipo" list (p.82).
//
// NOTE: the book gives Movement in centimetres; values here are converted to the
// inches used elsewhere in the app (8cm→3", 10→4, 12→5, 15→6, 20→8, 22→9).
// Stat columns in the book are M / HA(WS) / HP(BS) / F(S) / R(T) / H(W) / I / A / L(Ld).
// Dwarfs have no wizards; the Runesmith provides runecraft / anti-magic, not spellcasting.

const dwarf = (over: Partial<StatLine> = {}): StatLine => ({
  M: 3, WS: 4, BS: 3, S: 3, T: 4, W: 1, I: 2, A: 1, Ld: 9, ...over,
})

// --- Army-specific equipment options (per-model costs, from the equipment list p.82
//     and the per-unit option lines pp.85-89). Same `id` = mutually exclusive slot
//     reused across units at the unit's own price (cf. Chaos Dwarfs). ---
const SHIELD_1: EquipmentOption = { id: 'shield', name: 'Shield', pointsPerModel: 1 }
const TWO_HAND_2: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapon', pointsPerModel: 2 }
const SPEARS_1: EquipmentOption = { id: 'spears', name: 'Spears', pointsPerModel: 1 }
// OLD-25: every Dwarf war machine "cuenta con una dotación de tres artilleros
// Enanos" and offers them "armaduras ligeras invirtiendo un coste adicional de +2
// puntos por miniatura" (book pp.88-89, the same line under all six machines), so
// the upgrade is 3 x 2 = 6 points. It has to be `flat`: a war machine is a
// single-model entry to `entryPoints` (only role 'regiment' multiplies by
// `size`), and this option used to be a per-model 2 — charging 2 points for a
// three-man crew's armour. The book gives these machines no other option and no
// extra crew; the Gyrocopter is a single pilot and has none.
const CREW_LIGHT_ARMOUR: EquipmentOption = {
  id: 'light-armour',
  name: 'Crew light armour',
  pointsPerModel: 6,
  flat: true,
  description: 'Light armour for the machine\'s three Dwarf crew (book pp.88-89: +2 pts per crew model).',
  descEs: 'Armaduras ligeras para los tres artilleros Enanos de la dotación (libro pp.88-89: +2 ptos por miniatura de la dotación).',
}
// Enanos p.83 (OLD-71): "Porteador 8 5 4 4 4 1 3 2 9", M8cm = 3". The four bearers
// come with the Throne of Power, so they show while the Throne is bought.
const THRONE_BEARERS_PROFILE: ProfileBlock = {
  name: '4 Throne bearers', nameEs: '4 Porteadores',
  statLine: { M: 3, WS: 5, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 9 },
}
const RUNE_OF_STONE: EquipmentOption = { id: 'rune-of-stone', name: 'Rune of Stone (Paladin)', pointsPerModel: 5, flat: true }

const units: UnitProfile[] = [
  // ===== Characters (0-50%) =====
  {
    id: 'dw-general',
    name: 'Dwarf General',
    nameEs: 'General Enano',
    role: 'character',
    pointsPerModel: 160,
    statLine: dwarf({ WS: 7, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    // Enanos printed p.83 (OLD-71): "Si el General es el Alto Rey de los Enanos, podrá entrar
    // en combate sobre el Trono del Poder y acompañado por cuatro porteadores. El valor en
    // puntos total del Trono y sus porteadores es de 140 puntos." Same flat option as Thorgrim.
    options: [
      {
        id: 'throne-of-power', name: 'Throne of Power', pointsPerModel: 140, flat: true, profiles: [THRONE_BEARERS_PROFILE], onePerArmy: true, onlyAsGeneral: true,
        description: 'Only if the General is the High King of the Dwarfs: he enters battle on the Throne of Power with four bearers, 140 points for the Throne and bearers together (Enanos p.83).',
        descEs: 'Sólo si el General es el Alto Rey de los Enanos: entra en combate sobre el Trono del Poder acompañado por cuatro porteadores, 140 puntos por el Trono y sus porteadores (Enanos p.83).',
      },
    ],
    specialRules: [
      'Commander — up to 3 magic items',
      'Equipped with a hand weapon; may take any weapon/armour from the equipment list',
      'If the General is the High King he may ride the Throne of Power (+140, with 4 bearers)',
    ],
  },
  {
    id: 'dw-battle-standard',
    name: 'Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla',
    role: 'character',
    pointsPerModel: 98,
    statLine: dwarf({ WS: 5, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 9 }),
    isCharacter: true,
    characterRank: 'champion',
    canBeBSB: true,
    isBSB: true,
    max: 1,
    specialRules: ['0-1 Army Battle Standard', 'May carry one magic standard (or a rune of protection)'],
  },
  {
    id: 'dw-hero',
    name: 'Dwarf Hero',
    nameEs: 'Héroe Enano',
    role: 'character',
    pointsPerModel: 104,
    statLine: dwarf({ WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: true,
    specialRules: ['Up to 2 magic items', 'Equipped with axe, hammer or other hand weapon'],
  },
  {
    id: 'dw-paladin',
    name: 'Paladin',
    nameEs: 'Paladín',
    role: 'character',
    pointsPerModel: 48,
    statLine: dwarf({ WS: 5, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 9 }),
    isCharacter: true,
    characterRank: 'champion',
    // p.84: "Cualquier regimiento puede tener un Paladín [...] La excepción son las unidades de Matadores".
    leads: ['dw-warriors', 'dw-longbeards', 'dw-hammerers', 'dw-ironbreakers', 'dw-quarrellers', 'dw-thunderers', 'dw-miners'],
    takesRegimentKit: true,
    canBeGeneral: false,
    specialRules: [
      'Leads a regiment; armed and equipped as the rest of the unit',
      'Up to 1 magic item',
      'A Thunderer Paladin may instead take one or two pistols / a handgun',
    ],
  },
  {
    id: 'dw-runesmith',
    name: 'Runesmith',
    nameEs: 'Herrero Rúnico',
    role: 'character',
    pointsPerModel: 78,
    statLine: dwarf({ WS: 6, BS: 4, S: 4, T: 5, W: 2, I: 3, A: 2, Ld: 9 }),
    isCharacter: true,
    characterRank: 'hero',
    // Enanos p.84 and p.80 (OLD-69): a Runesmith of any type may carry up to three items.
    magicItemSlots: 3,
    canBeGeneral: false,
    max: 1,
    specialRules: [
      '0-1 Runesmith may be included (of any type)',
      'Up to 3 magic items (exception to the normal limits, due to runecraft)',
      'Anti-magic / runecraft — no spellcasting',
    ],
  },
  {
    id: 'dw-master-runesmith',
    name: 'Master Runesmith',
    nameEs: 'Maestro Herrero Rúnico',
    role: 'character',
    pointsPerModel: 187,
    statLine: dwarf({ WS: 7, BS: 5, S: 4, T: 6, W: 3, I: 4, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    // Enanos p.84 and p.80 (OLD-69): a Runesmith of any type may carry up to three items.
    magicItemSlots: 3,
    canBeGeneral: false,
    max: 1,
    specialRules: [
      '0-1 Runesmith (counts as the army Runesmith)',
      'Up to 3 magic items',
      'Anti-magic / runecraft — no spellcasting',
    ],
  },
  {
    id: 'dw-rune-lord',
    name: 'Rune Lord',
    nameEs: 'Gran Señor de las Runas',
    role: 'character',
    pointsPerModel: 306,
    statLine: dwarf({ WS: 8, BS: 6, S: 5, T: 6, W: 4, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    // Enanos p.84 and p.80 (OLD-69): a Runesmith of any type may carry up to three items.
    magicItemSlots: 3,
    canBeGeneral: false,
    max: 1,
    specialRules: [
      '0-1 Runesmith (counts as the army Runesmith)',
      'Up to 3 magic items',
      'Anti-magic / runecraft — no spellcasting',
    ],
  },
  {
    id: 'dw-anvil-of-doom',
    name: 'Anvil of Doom (+2 Guardians)',
    nameEs: 'Yunque del Destino (+2 Guardianes)',
    role: 'character',
    pointsPerModel: 200,
    isCharacter: true,
    characterRank: 'champion',
    canBeGeneral: false,
    max: 1,
    specialRules: [
      'Upgrade taken by a Runesmith — total cost +200 pts including the two guardians',
      'Each guardian is a Paladin with heavy armour and a two-handed hammer',
      'Guardians stay within 10cm of the anvil; immune to psychology while the Runesmith lives',
    ],
  },

  // ----- Paladin Slayers (champions for Slayer regiments) -----
  {
    id: 'dw-giant-slayer',
    name: 'Giant Slayer',
    nameEs: 'Matagigantes',
    role: 'character',
    pointsPerModel: 63,
    statLine: dwarf({ WS: 5, BS: 4, S: 4, T: 4, W: 1, I: 3, A: 2, Ld: 9 }),
    isCharacter: true,
    characterRank: 'champion',
    // p.84: "Una unidad de Matadores Enanos puede incluir cualquier cantidad de Paladines Matadores".
    leads: ['dw-slayers'],
    sharesRegiment: true,
    canBeGeneral: false,
    specialRules: ['Slayer Paladin', 'No armour', 'Up to 1 magic item', 'Leads a Slayer regiment'],
  },
  {
    id: 'dw-dragon-slayer',
    name: 'Dragon Slayer',
    nameEs: 'Matadragones',
    role: 'character',
    pointsPerModel: 136,
    statLine: dwarf({ WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['dw-slayers'],
    sharesRegiment: true,
    canBeGeneral: false,
    specialRules: ['Slayer Paladin', 'No armour', 'Up to 1 magic item', 'Leads a Slayer regiment'],
  },
  {
    id: 'dw-demon-slayer',
    name: 'Daemon Slayer',
    nameEs: 'Matademonios',
    role: 'character',
    pointsPerModel: 210,
    statLine: dwarf({ WS: 7, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['dw-slayers'],
    sharesRegiment: true,
    canBeGeneral: false,
    specialRules: ['Slayer Paladin', 'No armour', 'Up to 1 magic item', 'Leads a Slayer regiment'],
  },

  // ===== Special characters (0-1 each; fixed equipment & magic runes) =====
  // OLD-69: each rune group is one runic item, a magic item that uses a slot of the
  // allowance (Enanos p.24 and p.80). Its master runes join army-wide uniqueness
  // (p.24, Law 4: no master rune may be used more than once).
  // p.81: their items are priced apart "para que puedan cambiarse o no emplearse", so each may be
  // left out and its slot reused (`fixedItemsOptional`, owner ruling 2026-12-22).
  {
    id: 'dw-king-kazador',
    fixedItemsOptional: true,
    name: 'King Kazador of Karak Azul',
    nameEs: 'Rey Kazador de Karak Azul',
    role: 'character',
    pointsPerModel: 174,
    statLine: dwarf({ WS: 7, BS: 6, S: 5, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Enanos p.90: the book prices the runes per group, "+Runas de Arma +170 / +Runas de
    // Defensa +100 / +Runas Talismánicas +50", all carried by his fixed kit (OLD-63).
    fixedExtras: [
      { id: 'weapon-runes', category: 'weapon', name: 'Weapon Runes (Hammer of Karak Azul)', nameEs: 'Runas de Arma (Martillo de Karak Azul)', points: 170, magicItem: true, uniqueItemIds: ['mi-master-rune-of-death'] },
      { id: 'defence-runes', category: 'armour', name: 'Defence Runes (Armour of the King of Karak Azul)', nameEs: 'Runas de Defensa (Armadura del Rey de Karak Azul)', points: 100, magicItem: true, uniqueItemIds: ['mi-master-rune-of-adamant'] },
      { id: 'talismanic-runes', name: 'Talismanic Runes (Horn of Storms)', nameEs: 'Runas Talismánicas (Cuerno de las Tormentas)', points: 50, magicItem: true, uniqueItemIds: ['mi-master-rune-of-dread'] },
    ],
    specialRules: [
      'Special character (+1 rune modifier)',
      'Weapon Runes +170 / Defence Runes +100 / Talismanic Runes +50 (total 494 pts)',
      'Hammer of Karak Azul (two-handed; Master Rune of Death, Rune of Striking, Rune of Power)',
      'Armour of the King of Karak Azul; the Horn of Storms',
    ],
  },
  {
    id: 'dw-ungrim-ironfist',
    fixedItemsOptional: true,
    name: 'Ungrim Ironfist, Slayer King of Karak Kadrin',
    nameEs: 'Ungrim Puño de Hierro, Rey Matador de Karak Kadrin',
    role: 'character',
    pointsPerModel: 210,
    statLine: dwarf({ WS: 7, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Enanos p.91: runes priced per group, +90 / +55 / +70 (OLD-63).
    fixedExtras: [
      { id: 'weapon-runes', category: 'weapon', name: 'Weapon Runes (Axe of Dargo)', nameEs: 'Runas de Arma (Hacha de Dargo)', points: 90, magicItem: true },
      { id: 'defence-runes', category: 'armour', name: 'Defence Runes (Crown of the Slayers)', nameEs: 'Runas de Defensa (Corona de los Matadores)', points: 55, magicItem: true },
      { id: 'talismanic-runes', name: 'Talismanic Runes (Dragon Cloak)', nameEs: 'Runas Talismánicas (Capa de Dragón)', points: 70, magicItem: true, uniqueItemIds: ['mi-master-rune-of-spite'] },
    ],
    specialRules: [
      'Special character (+1 rune modifier)',
      'Weapon Runes +90 / Defence Runes +55 / Talismanic Runes +70 (total 425 pts)',
      'Slayer King — cannot be broken in close combat; Slayer skill (always wounds T>S on 4+)',
      'Heavy armour, Axe of Dargo, Crown of the Slayers, Dragon Cloak',
    ],
  },
  {
    id: 'dw-kragg-the-grim',
    fixedItemsOptional: true,
    name: 'Kragg the Grim, Lord of the Runes',
    nameEs: 'Kragg el Severo, Señor de las Runas',
    role: 'character',
    pointsPerModel: 309,
    statLine: dwarf({ WS: 8, BS: 6, S: 5, T: 6, W: 4, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    // Enanos p.84 (OLD-69): a Runesmith of any type carries up to three items; his three
    // runic items (p.92) fill them.
    magicItemSlots: 3,
    canBeGeneral: false,
    max: 1,
    // Enanos p.92: runes priced per group, +165 / +150 / +45 (OLD-63).
    fixedExtras: [
      { id: 'weapon-runes', category: 'weapon', name: 'Weapon Runes (Hammer of Kragg)', nameEs: 'Runas de Arma (Martillo de Kragg)', points: 165, magicItem: true },
      { id: 'defence-runes', category: 'armour', name: 'Defence Runes (Armour of Kragg)', nameEs: 'Runas de Defensa (Armadura de Kragg)', points: 150, magicItem: true, uniqueItemIds: ['mi-master-rune-of-adamant'] },
      { id: 'talismanic-runes', name: 'Talismanic Runes (Runic Staff)', nameEs: 'Runas Talismánicas (Bastón Rúnico)', points: 45, magicItem: true },
    ],
    specialRules: [
      'Special character (runesmith; +1 rune modifier, profile S modifier +10)',
      'Weapon Runes +165 / Defence Runes +150 / Talismanic Runes +45 (total 669 pts)',
      'Hammer of Kragg (Master Rune of Kragg, Rune of Destruction, Rune of Fury — wielder S10)',
      'Armour of Kragg & Runic Staff (auto-dispel one spell, ignores difficult terrain)',
    ],
  },
  {
    id: 'dw-gotrek',
    fixedItemsOptional: true,
    name: 'Gotrek Gurnisson',
    nameEs: 'Gotrek Gurnisson',
    role: 'character',
    pointsPerModel: 225,
    statLine: dwarf({ WS: 8, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    // Enanos p.94 (OLD-69): his axe is the only magic item he may have.
    magicItemSlots: 1,
    allowedMagicItems: [],
    canBeGeneral: false,
    max: 1,
    // Enanos p.93: "+Hacha de Gotrek +125", always carried (OLD-63).
    fixedMagicItems: [{ id: 'mi-axe-of-gotrek' }],
    specialRules: [
      'Special character (Slayer; must be fielded with Felix)',
      'Axe of Gotrek +125 pts (two-handed rune axe)',
      'Slayer rules apply; The Doom of Gotrek (4+ ignores an otherwise fatal wound, protects vs magic)',
    ],
  },
  {
    id: 'dw-felix',
    fixedItemsOptional: true,
    name: 'Felix Jaeger',
    nameEs: 'Felix Jaeger',
    role: 'character',
    pointsPerModel: 77,
    statLine: dwarf({ M: 4, WS: 6, BS: 5, S: 4, T: 4, W: 2, I: 5, A: 3, Ld: 8 }),
    isCharacter: true,
    characterRank: 'hero',
    // Enanos p.94 (OLD-69): his sword is the only magic item he may have.
    magicItemSlots: 1,
    allowedMagicItems: [],
    canBeGeneral: false,
    max: 1,
    // Enanos p.93: "empuña una Espada de Bronce Fulgurante" (+50), always carried (OLD-63).
    fixedMagicItems: [{ id: 'mi-sword-of-shining-bronze' }],
    specialRules: [
      'Special character (human; must be fielded with Gotrek)',
      "Sword of Felix +50 pts (Sword of Bronze Fulgurante — +2 attacks)",
      'Light armour; shares the protection of The Doom of Gotrek while Gotrek lives',
    ],
  },
  {
    id: 'dw-thorgrim',
    fixedItemsOptional: true,
    name: 'High King Thorgrim Grudgebearer',
    nameEs: 'Alto Rey Thorgrim Portarrencores',
    role: 'character',
    pointsPerModel: 160,
    statLine: dwarf({ WS: 7, BS: 6, S: 4, T: 5, W: 3, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    canBeGeneral: true,
    max: 1,
    // Enanos p.94: he "va armado con el Hacha de Grimnir", "entra siempre en batalla con la
    // Armadura de Skaldor" and wears the Corona and the Gran Libro: four fixed items, one more
    // than a lord's three slots. The Throne is a player choice: the page reads both "Es
    // transportado sobre el Trono" and "puede entrar en combate sentado en el Trono".
    magicItemSlots: 4,
    fixedMagicItems: [
      { id: 'mi-great-book-of-grudges' }, { id: 'mi-dragon-crown-of-karaz' },
      { id: 'mi-armour-of-skaldor' }, { id: 'mi-axe-of-grimnir' },
    ],
    options: [
      {
        id: 'throne-of-power', name: 'Throne of Power', pointsPerModel: 140, flat: true, profiles: [THRONE_BEARERS_PROFILE], onePerArmy: true,
        description: 'Thorgrim may enter battle seated on the Throne of Power, carried by four bearers (Enanos p.94). The page reads both "is carried on the Throne" and "may enter combat seated on the Throne", so the player decides.',
        descEs: 'Thorgrim puede entrar en combate sentado en el Trono del Poder, acompañado por sus cuatro porteadores (Enanos p.94). La página dice a la vez "Es transportado sobre el Trono" y "puede entrar en combate sentado en el Trono", así que decide el jugador.',
      },
    ],
    specialRules: [
      'Special character (High King)',
      'Great Book of Grudges +50 / Throne of Power +140 / Crown of the Dragon of Karaz +75 / Armour of Skaldor +75 / Axe of Grimnir +125 (total 485 pts, 625 with the Throne)',
      'May be carried on the Throne of Power by four bearers (+140 pts); subject to Hatred (all enemies)',
    ],
  },
  {
    id: 'dw-josef-bugman',
    fixedItemsOptional: true,
    name: 'Josef Bugman',
    nameEs: 'Josef Bugman',
    role: 'character',
    pointsPerModel: 111,
    statLine: dwarf({ WS: 6, BS: 5, S: 4, T: 5, W: 2, I: 4, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    max: 1,
    // Enanos p.95: "+Runas de Armas +40 / +Jarra de Cerveza Rúnica +25". The tankard is a
    // fixed item at his page price; the magic-item card stays at 50 (Magia p.38, p.74).
    fixedExtras: [
      { id: 'weapon-runes', category: 'weapon', name: "Weapon Runes (Bugman's rune axe)", nameEs: 'Runas de Arma (hacha rúnica de Bugman)', points: 40, magicItem: true },
    ],
    fixedMagicItems: [{ id: 'mi-bugmans-tankard', points: 25 }],
    specialRules: [
      'Special character (+1 rune modifier)',
      'Weapon Runes +40 / Bugman\'s Ale Tankard +25 (total 176 pts)',
      'Two-handed rune axe (Rune of Strength +1 S, Rune of Fury +1 A), crossbow, light armour & shield',
    ],
  },
  {
    id: 'dw-burlok-damminson',
    fixedItemsOptional: true,
    name: 'Burlok Damminson, Master Engineer',
    nameEs: 'Burlok Damminson, Maestro Ingeniero',
    role: 'character',
    pointsPerModel: 130,
    statLine: dwarf({ WS: 6, BS: 6, S: 7, T: 5, W: 3, I: 4, A: 3, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    canBeGeneral: false,
    max: 1,
    // Enanos p.96: runes priced per group, +25 / +55 (OLD-63).
    fixedExtras: [
      { id: 'weapon-runes', category: 'weapon', name: "Weapon Runes (Burlok's Hammer)", nameEs: 'Runas de Arma (Martillo de Burlok)', points: 25, magicItem: true, uniqueItemIds: ['mi-master-rune-of-swiftness'] },
      { id: 'defence-runes', category: 'armour', name: "Defence Runes (Burlok's Armour)", nameEs: 'Runas de Defensa (Armadura de Burlok)', points: 55, magicItem: true },
    ],
    specialRules: [
      'Special character (Master Engineer; +1 rune modifier)',
      'Weapon Runes +25 / Defence Runes +55 (total 210 pts)',
      "Burlok's Hammer (Master Rune of Swiftness — always strikes first), Burlok's Armour (heavy Gromril, +1 save & +1 T)",
    ],
  },

  // ===== Regiments (25%+) =====
  {
    id: 'dw-longbeards',
    championKit: ['heavy-armour', 'shield'],
    name: 'Longbeards',
    nameEs: 'Barbaslargas',
    role: 'regiment',
    pointsPerModel: 15,
    // Profile p.85.
    statLine: dwarf({ WS: 5, S: 4, I: 3 }),
    minSize: 5,
    max: 1,
    specialRules: [
      '0-1 regiment',
      'Heavy armour & shield (4+ save)',
      'Hand weapons (axes & swords)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-hammerers',
    championKit: ['heavy-armour', 'shield'],
    name: 'Hammerers',
    nameEs: 'Martilladores',
    role: 'regiment',
    pointsPerModel: 15,
    // Profile p.85.
    statLine: dwarf({ WS: 5, S: 4, I: 3 }),
    minSize: 5,
    max: 1,
    options: [TWO_HAND_2],
    specialRules: [
      '0-1 regiment',
      'Heavy armour & shield (4+ save)',
      'Hammers (may take two-handed hammers for +2/model)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-ironbreakers',
    championKit: ['heavy-armour', 'shield'],
    name: 'Ironbreakers',
    nameEs: 'Rompehierros',
    role: 'regiment',
    pointsPerModel: 20,
    // Profile p.86.
    statLine: dwarf({ WS: 5, S: 4, I: 3 }),
    minSize: 5,
    max: 1,
    options: [RUNE_OF_STONE],
    specialRules: [
      '0-1 regiment',
      'Heavy armour & shield + Rune of Stone (3+ save)',
      'Hand weapons (axes & hammers)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-warriors',
    championKit: ['light-armour', 'shield'],
    name: 'Dwarf Warriors',
    nameEs: 'Guerreros Enanos',
    role: 'regiment',
    pointsPerModel: 11,
    statLine: dwarf(),
    minSize: 5,
    options: [TWO_HAND_2, SPEARS_1],
    specialRules: [
      'Light armour & shield (5+ save)',
      'Hand weapons (mainly axes)',
      'May take two-handed weapons (+2/model) or spears (+1/model)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-quarrellers',
    championKit: ['light-armour', 'crossbow'],
    name: 'Crossbowmen',
    nameEs: 'Ballesteros',
    role: 'regiment',
    pointsPerModel: 13,
    statLine: dwarf(),
    minSize: 5,
    options: [TWO_HAND_2, SHIELD_1],
    specialRules: [
      'Light armour (6+ save)',
      'Crossbows & hand weapons',
      'May take two-handed weapons (+2/model) or shields (+1/model, 5+ save)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-thunderers',
    championKit: ['light-armour', 'handgun'],
    name: 'Thunderers',
    nameEs: 'Atronadores',
    role: 'regiment',
    pointsPerModel: 13,
    statLine: dwarf(),
    minSize: 5,
    specialRules: [
      'Light armour (6+ save)',
      'Handguns (arquebuses) & hand weapons',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-miners',
    championKit: ['heavy-armour', 'great-weapon'],
    name: 'Dwarf Miners',
    nameEs: 'Mineros',
    role: 'regiment',
    pointsPerModel: 13,
    statLine: dwarf(),
    minSize: 5,
    max: 1,
    options: [SHIELD_1],
    specialRules: [
      '0-1 regiment',
      'Heavy armour (5+ save)',
      'Two-handed mining picks',
      'May take shields (+1/model)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'dw-slayers',
    name: 'Slayers',
    nameEs: 'Matadores',
    role: 'regiment',
    pointsPerModel: 11,
    statLine: dwarf(),
    minSize: 5,
    specialRules: [
      'No armour (reject the concept of self-preservation)',
      'Great axes (may take two-handed axes for +2/model, or an axe in each hand for +1/model)',
      'May include any number of Slayer Paladins (Giant/Dragon/Daemon Slayers)',
    ],
  },

  // ===== War machines (0-25%) =====
  {
    id: 'dw-cannon',
    name: 'Cannon',
    nameEs: 'Cañón',
    role: 'warmachine',
    pointsPerModel: 110,
    statLine: dwarf(),
    options: [CREW_LIGHT_ARMOUR],
    specialRules: [
      'War machine — 3 Dwarf crew with hand weapons',
      'Cannon: 120cm, S10, D4 wounds, no armour save',
    ],
  },
  {
    id: 'dw-organ-gun',
    name: 'Organ Gun',
    nameEs: 'Cañón Órgano',
    role: 'warmachine',
    pointsPerModel: 65,
    statLine: dwarf(),
    options: [CREW_LIGHT_ARMOUR],
    specialRules: [
      'War machine — 3 Dwarf crew with hand weapons',
      'Organ Gun: 120cm, S10, D3 wounds, no save modifier',
    ],
  },
  {
    id: 'dw-flame-cannon',
    name: 'Flame Cannon',
    nameEs: 'Cañón Lanzallamas',
    role: 'warmachine',
    pointsPerModel: 119,
    statLine: dwarf(),
    options: [CREW_LIGHT_ARMOUR],
    specialRules: [
      'War machine — 3 Dwarf crew with hand weapons',
      'Flame Cannon: 120cm, S5, D3 wounds, save -2',
    ],
  },
  {
    id: 'dw-bolt-thrower',
    name: 'Bolt Thrower',
    nameEs: 'Lanzavirotes',
    role: 'warmachine',
    pointsPerModel: 54,
    statLine: dwarf(),
    options: [CREW_LIGHT_ARMOUR],
    specialRules: [
      'War machine — 3 Dwarf crew with hand weapons',
      'Bolt Thrower: 120cm, S5 (-1 per rank passed), D4 wounds, no armour save',
    ],
  },
  {
    id: 'dw-stone-thrower-small',
    name: 'Small Stone Thrower',
    nameEs: 'Lanzarrocas Pequeño',
    role: 'warmachine',
    pointsPerModel: 74,
    statLine: dwarf(),
    options: [CREW_LIGHT_ARMOUR],
    specialRules: [
      'War machine — 3 Dwarf crew with hand weapons',
      'Small Stone Thrower: 120cm, S7, D3 wounds, no armour save',
    ],
  },
  {
    id: 'dw-stone-thrower-great',
    name: 'Great Stone Thrower',
    nameEs: 'Lanzarrocas Grande',
    role: 'warmachine',
    pointsPerModel: 104,
    statLine: dwarf(),
    options: [CREW_LIGHT_ARMOUR],
    specialRules: [
      'War machine — 3 Dwarf crew with hand weapons',
      'Great Stone Thrower: 150cm, S10, D6 wounds, no armour save',
    ],
  },
  {
    id: 'dw-gyrocopter',
    name: 'Gyrocopter',
    nameEs: 'Girocóptero',
    role: 'warmachine',
    pointsPerModel: 100,
    statLine: { M: 24, WS: 0, BS: 0, S: 6, T: 7, W: 3, I: 0, A: 0, Ld: 0 },
    specialRules: [
      'Flying machine (Move 60cm) with a Dwarf Pilot (WS4 BS3 S3 T4 W1 I2 A1 Ld9)',
      'Steam Cannon: flame template, S4, 1 wound, no save',
    ],
  },

  // ===== Monsters (0-25%) =====
  {
    id: 'dw-giant-spider',
    name: 'Giant Spider',
    nameEs: 'Araña Gigante',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: ['Captive monster'],
  },
  {
    id: 'dw-giant-scorpion',
    name: 'Giant Scorpion',
    nameEs: 'Escorpión Gigante',
    role: 'monster',
    pointsPerModel: 50,
    statLine: { M: 5, WS: 3, BS: 0, S: 5, T: 4, W: 4, I: 1, A: 2, Ld: 7 },
    specialRules: ['Captive monster'],
  },
  {
    id: 'dw-basilisk',
    name: 'Basilisk',
    nameEs: 'Basilisco',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 },
    specialRules: ['Captive monster'],
  },
  {
    id: 'dw-swarms',
    name: 'Swarms',
    nameEs: 'Enjambres',
    role: 'monster',
    pointsPerModel: 100,
    statLine: { M: 5, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 },
    specialRules: [
      'Rats M6 / Toads M4 / Lizards M4 / Bats M8 / Snakes M3 / Insects-Spiders M4 / Scorpions M4',
      'Statline shown is the common Swarm profile (S3 T2 W5 A5 Ld10)',
    ],
  },
  {
    id: 'dw-dragon',
    name: 'Dragon',
    nameEs: 'Dragón',
    role: 'monster',
    pointsPerModel: 450,
    statLine: { M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 },
    specialRules: ['Captive monster', 'Flying', 'Terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'dw-great-dragon',
    name: 'Great Dragon',
    nameEs: 'Gran Dragón',
    role: 'monster',
    pointsPerModel: 600,
    // Profile p.89.
    statLine: { M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 },
    specialRules: ['Captive monster', 'Flying', 'Terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'dw-emperor-dragon',
    name: 'Emperor Dragon',
    nameEs: 'Dragón Emperador',
    role: 'monster',
    pointsPerModel: 750,
    // Profile p.89.
    statLine: { M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 },
    specialRules: ['Captive monster', 'Flying', 'Terror', 'Large target', 'Breath weapon'],
  },
  {
    id: 'dw-griffon',
    name: 'Griffon',
    nameEs: 'Grifo',
    role: 'monster',
    pointsPerModel: 150,
    statLine: { M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 },
    specialRules: ['Captive monster', 'Flying', 'Large target'],
  },
  {
    id: 'dw-hippogriff',
    name: 'Hippogriff',
    nameEs: 'Hipogrifo',
    role: 'monster',
    pointsPerModel: 145,
    statLine: { M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 },
    specialRules: ['Captive monster', 'Flying', 'Large target'],
  },
  {
    id: 'dw-hydra',
    name: 'Hydra',
    nameEs: 'Hidra',
    role: 'monster',
    pointsPerModel: 225,
    statLine: { M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 },
    specialRules: ['Captive monster', 'Large target'],
  },
  {
    id: 'dw-manticore',
    name: 'Manticore',
    nameEs: 'Mantícora',
    role: 'monster',
    pointsPerModel: 200,
    statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 },
    specialRules: ['Captive monster', 'Flying', 'Large target'],
  },
  {
    id: 'dw-chimera',
    name: 'Chimera',
    nameEs: 'Quimera',
    role: 'monster',
    pointsPerModel: 250,
    statLine: { M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 },
    specialRules: ['Captive monster', 'Large target'],
  },
  {
    id: 'dw-winged-serpent',
    name: 'Winged Serpent',
    nameEs: 'Serpiente Alada',
    role: 'monster',
    pointsPerModel: 180,
    statLine: { M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 },
    specialRules: ['Captive monster', 'Flying', 'Large target'],
  },
]

/** Every Runesmith, special characters included. */
const RUNESMITHS = ['dw-runesmith', 'dw-master-runesmith', 'dw-rune-lord', 'dw-kragg-the-grim']

export const DWARFS: Army = {
  id: 'dwarfs',
  name: 'Dwarfs',
  nameEs: 'Enanos',
  composition: STANDARD_5E_COMPOSITION,
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    unitGroupCaps: [
      // p.84 "un único Herrero Rúnico"; p.81, on special characters: "sólo podrá haber un
      // Herrero Rúnico en el ejército", so Kragg fills the place.
      { ids: RUNESMITHS, max: 1, labelEn: 'Runesmiths', labelEs: 'Herreros Rúnicos' },
    ],
    // Book p.87: an army may not include more Slayer regiments than regiments of
    // normal Dwarf warriors of any other type. Entry-count: Slayers ≤ other warrior regiments.
    ratioCaps: [
      {
        unitId: 'dw-slayers',
        perUnit: {
          ids: ['dw-warriors', 'dw-longbeards', 'dw-hammerers', 'dw-ironbreakers', 'dw-quarrellers', 'dw-thunderers', 'dw-miners'],
        },
        labelEn: 'Slayers',
        labelEs: 'Matadores',
      },
    ],
    dependencies: [
      // p.84: the Anvil is what a Runesmith goes to war on ("Un Herrero Rúnico puede entrar en combate sobre un Yunque").
      { unitId: 'dw-anvil-of-doom', requiresAnyOf: RUNESMITHS, labelEn: 'Anvil of Doom', labelEs: 'Yunque del Destino', requiresLabelEn: 'a Runesmith', requiresLabelEs: 'un Herrero Rúnico' },
      { unitId: 'dw-gotrek', requiresAnyOf: ['dw-felix'], labelEn: 'Gotrek Gurnisson', labelEs: 'Gotrek Gurnisson' },
      { unitId: 'dw-felix', requiresAnyOf: ['dw-gotrek'], labelEn: 'Felix Jaeger', labelEs: 'Felix Jaeger' },
    ],
  },
}
