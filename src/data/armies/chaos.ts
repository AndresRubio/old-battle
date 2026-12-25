import type { Army, EquipmentOption, MountOption, ProfileBlock, StatLine, StatNotes, UnitProfile } from '../types'
import { STANDARD_5E_COMPOSITION } from '../types'
import { COMMON_MAGIC_ITEMS } from '../magicItems'

// Chaos — data transcribed from TWO 1998 Spanish army books, combined
// into one cohesive Chaos army for Fantasy Battle 5th edition:
//   • the official "Reino del Caos" army book (Tuomas Pirinen & Rick Priestley,
//     1998) — Bestiary "Bestiario Mortal" / "Grimorius Daemonicus" (pp.74-90)
//     and the three army lists "El Ejército del Caos": Hordas de Guerreros del
//     Caos (pp.100-105), Hordas de Hombres Bestia (pp.106-110), Legiones
//     Demoníacas (pp.112-117) and Grey Infernal (pp.118-120).
//   • the official "Paladines del Caos" book (Tuomas Pirinen, 1998) — Señores del
//     Caos special characters (Arbaal el Invencible p.28, Dechala la Renegada
//     p.26).
//
// All points, profiles, equipment costs and 0-1 limits are taken directly from
// the printed pages of those books.
//
// NOTE: the books give Movement in centimetres; values here are converted to
// the inches used elsewhere in the app (8cm→3", 10→4, 12→5, 15→6, 18→7, 20→8,
// 22→9, 25→10, 30→12; ≈cm÷2.5). Stat columns in the books are
// M / HA(WS) / HP(BS) / F(S) / R(T) / H(W) / I / A / L(Ld).

const statline = (over: Partial<StatLine> = {}): StatLine => ({
  M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 1, I: 6, A: 2, Ld: 9, ...over,
})

// --- Army-specific equipment options (per-model costs from the army lists).
//     Same `id` = mutually exclusive slot reused across units at the unit's own
//     price (cf. Dark Elves / Chaos Dwarfs). ---
const SHIELD_1: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 1 }
const SHIELD_2: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 2 }
const SHIELD_HALF: EquipmentOption = { id: 'shield', name: 'Shields', pointsPerModel: 0.5 }
// A model wears one body armour (Reglamento p.30), and Reino del Caos p.100
// gives characters "Armadura Ligera (+2), Armadura Pesada (+3) o Armadura del
// Caos (+10)": all three carry exclusiveGroup 'armour', so validateRoster warns
// if a model buys two.
const LIGHT_ARMOUR_2: EquipmentOption = { id: 'light-armour', name: 'Light armour', pointsPerModel: 2, exclusiveGroup: 'armour' }
// Chaos Armour for regiments: Warriors +7/model (p.103), Knights +14/model (p.103)
const CHAOS_ARMOUR_7: EquipmentOption = { id: 'chaos-armour', name: 'Chaos armour', pointsPerModel: 7 }
const CHAOS_ARMOUR_14: EquipmentOption = { id: 'chaos-armour', name: 'Chaos armour', pointsPerModel: 14 }
// Chaos Armour for characters: +10 pts flat (Reino del Caos p.100), an
// alternative to light or heavy armour — same exclusiveGroup.
const CHAOS_ARMOUR_10: EquipmentOption = { id: 'chaos-armour', name: 'Chaos armour', pointsPerModel: 10, exclusiveGroup: 'armour' }
const HEAVY_ARMOUR_3: EquipmentOption = { id: 'heavy-armour', name: 'Heavy armour', pointsPerModel: 3, exclusiveGroup: 'armour' }
const ADD_HAND_WEAPON_1: EquipmentOption = { id: 'add-hand-weapon', name: 'Additional hand weapon', pointsPerModel: 1 }
const TWO_HAND_2: EquipmentOption = { id: 'two-hand', name: 'Two-handed weapons', pointsPerModel: 2 }
const HALBERD_2: EquipmentOption = { id: 'halberd', name: 'Halberd', pointsPerModel: 2 }
const FLAIL_1: EquipmentOption = { id: 'flail', name: 'Flail', pointsPerModel: 1 }
const FLAIL_2: EquipmentOption = { id: 'flail', name: 'Flail', pointsPerModel: 2 }
const SPEAR_1: EquipmentOption = { id: 'spear', name: 'Spear', pointsPerModel: 1 }
const SPEAR_HALF: EquipmentOption = { id: 'spear', name: 'Spear', pointsPerModel: 0.5 }
// Characters only: "Lanza de Caballería (+2 puntos) en el caso que se trate de
// una miniatura a caballo" (Reino del Caos pp.100-102).
const CAV_LANCE_2: EquipmentOption = { id: 'cav-lance', name: 'Cavalry lance', pointsPerModel: 2, requiresMount: true }
// The army list joins these weapons with "o": the model takes one of them, so
// validateRoster warns when it buys two.
const oneExtraWeapon = (...weapons: EquipmentOption[]): EquipmentOption[] =>
  weapons.map((o) => ({ ...o, exclusiveGroup: 'weapon' }))
// OLD-82: "un arma de mano adicional (+1 punto), Arma a Dos Manos (+2 puntos), Alabarda
// (+2 puntos), Lanza (+1 punto) o Flagelo (+1 punto)" (pp.106, 110); the Chaos
// characters' list adds the cavalry lance to the same choice (pp.100-102).
const BEAST_CHARACTER_WEAPONS = oneExtraWeapon(ADD_HAND_WEAPON_1, TWO_HAND_2, HALBERD_2, SPEAR_1, FLAIL_1)
const CHAOS_CHARACTER_WEAPONS = [...BEAST_CHARACTER_WEAPONS, ...oneExtraWeapon(CAV_LANCE_2)]
// "Arma a Dos Manos (+2 puntos por miniatura), Alabardas (+2 puntos), o un arma de mano
// adicional (+1 punto)" (p.103), for Chaos Warriors and the Swords of Chaos made from them.
const CHAOS_WARRIOR_WEAPONS = oneExtraWeapon(TWO_HAND_2, HALBERD_2, ADD_HAND_WEAPON_1)
const SCYTHED_WHEELS: EquipmentOption = { id: 'scythed-wheels', name: 'Scythed wheels', pointsPerModel: 20, flat: true }

// --- Unit officers (OLD-76). A Chaos Warrior or Knight may lead Marauders,
//     Marauder Horsemen or Chaos Hounds. He "actúa exactamente como Paladín
//     de la unidad" (Reglamento p.61) and may issue and accept challenges, but
//     "no se trata de un personaje" and "no puede poseer objetos mágicos": a
//     per-entry option of the regiment, outside the Characters allowance.
//     Profiles from the army-list rows, read at 160 dpi: "Oficial Guerrero del
//     Caos 10 6 6 4 4 1 6 2 9" (pp.103, 104), "Oficial Caballero del Caos 10 6
//     6 4 4 1 6 2 9" and "Corcel del Caos 20 4 0 4 4 1 4 1 5" (p.105). ---
const OFFICER_STATS: StatLine = { M: 4, WS: 6, BS: 6, S: 4, T: 4, W: 1, I: 6, A: 2, Ld: 9 }
const OFFICER_DESC = 'Leads the unit and acts as its champion (Reglamento p.61): may issue and accept challenges. Not a character: may not carry magic items.'
const OFFICER_DESC_ES = 'Está al mando de la unidad y actúa como su Paladín (Reglamento p.61): puede lanzar y aceptar desafíos. No es un personaje: no puede poseer objetos mágicos.'
const KIT_DESC = ' Armed and equipped exactly like his unit, at the same cost.'
const KIT_DESC_ES = ' Va armado y equipado exactamente igual que su unidad, por el mismo coste.'

// Chariot crew kit is priced "por tripulante" (Reino del Caos pp.104, 109), and
// every Chaos chariot has two crewmen (`baseCrew: 2`). The book writes the rate
// out for some items only ("Alabarda (+2 puntos)") but lists them in the same
// sentence as the per-crewman ones, so all crew kit is per crewman.
const perCrewman = (o: EquipmentOption): EquipmentOption => ({ ...o, perCrewman: true })
// The crew's weapons are joined by "o" as well: one for each crewman.
const oneCrewWeapon = (...weapons: EquipmentOption[]): EquipmentOption[] =>
  weapons.map((o) => ({ ...perCrewman(o), exclusiveGroup: 'crew-weapon' }))
// "un Arma a Dos Manos (+2 puntos por tripulante), Flagelo (+1 punto), o Alabarda (+2 puntos)" (p.104).
const CHAOS_CHARIOT_CREW_OPTIONS: EquipmentOption[] = [...oneCrewWeapon(TWO_HAND_2, HALBERD_2, FLAIL_1), perCrewman(SHIELD_1)]

// --- Character mounts (Reino del Caos pp.100-102; mount profiles from the
//     bestiary pp.74-90 / 114-117). In 5th ed a character's mount cost is added
//     to the model and the pair counts under the Characters % allowance.
//     Per pp.100-102 a character may always take a Chaos Steed (+4); a daemonic
//     mount (Juggernaut/Disc/Steed of Slaanesh/Beast of Nurgle) requires the
//     matching Mark of Chaos — enforced via `requiresOption`. (A character may
//     also ride a Grey Infernal monster, but the book treats that monster as an
//     ALLY against the 25% allowance, not a folded mount, so it is NOT offered
//     here — field the standalone monster entry instead.) ---
// Reino del Caos printed p.76 and p.103: "Corcel del Caos 20 4 0 4 4 1 4 1 5" (OLD-73).
const CHAOS_STEED_STATS: StatLine = { M: 8, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 1, Ld: 5 }
// OLD-77 — printed p.83 (and the same row on pp.113-114): "Juggernaut 18 3 0 5 5 3 2 2 10".
const JUGGERNAUT_STATS: StatLine = { M: 7, WS: 3, BS: 0, S: 5, T: 5, W: 3, I: 2, A: 2, Ld: 10 }
// OLD-77 — printed p.87: "Disco Volador 30 3 0 3 3 1 3 1 10".
const DISC_STATS: StatLine = { M: 12, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 10 }
// Corcel de Slaanesh (p.117): M30→12", WS3 S4 T5 W1 I6 A1 Ld10.
const STEED_OF_SLAANESH_STATS: StatLine = { M: 12, WS: 3, BS: 0, S: 4, T: 5, W: 1, I: 6, A: 1, Ld: 10 }
// OLD-43 — Bestia de Nurgle, Reino del Caos printed p.85 = PDF 87 (the "p.115"
// this comment used to cite was not a page of this book):
//   "Bestia de Nurgle  8  3  0  3  5  3  3  1D6  6"
// M 8cm → 3". The Attacks column prints a DICE EXPRESSION, confirmed by the
// rules text ("Las Bestias pueden efectuar 1D6 ataques"), so A is absent from
// the statline and carried as a book token instead — see UnitProfile.statNotes.
const BEAST_OF_NURGLE_STATS: Partial<StatLine> = { M: 3, WS: 3, BS: 0, S: 3, T: 5, W: 3, I: 3, Ld: 6 }
const BEAST_OF_NURGLE_NOTES: StatNotes = { A: '1D6' }

// OLD-38 — Reino del Caos printed p.104 = PDF 106, "CARRUAJES DEL CAOS": a
// single entry prints ONE chassis row ("Carruaje - - - 7 7 3 1 - -") that
// covers BOTH variants described in the prose — a Chaos Chariot (crew of 2
// Chaos Warriors, drawn by 2 Chaos Steeds, 122 pts) or a Marauder Chariot
// (crew of 2 Marauders, drawn by 2 War Horses, 80 pts). Shared here so the
// two chariots below cannot drift apart (mirrors CHARIOT_CHASSIS_STATS in
// orcsGoblins.ts).
const CHAOS_CHARIOT_CHASSIS_STATS = { S: 7, T: 7, W: 3, I: 1 } as const

// "Si la miniatura está montada en un Corcel del Caos, éste puede equiparse con
// Barda (+4 puntos)" — the same line for every character that may ride one
// (Reino del Caos pp.100-102). A mount option, so it is offered only while the
// rider is on the Chaos Steed and goes stale if the mount changes.
const CHAOS_STEED_MOUNT: MountOption = {
  id: 'mount-chaos-steed', name: 'Chaos Steed', nameEs: 'Corcel del Caos',
  points: 4, statLine: CHAOS_STEED_STATS,
  options: [{ id: 'mount-chaos-steed-barding', name: 'Barding', pointsPerModel: 4 }],
}
// The daemonic mounts themselves, at the price every list prints for them. The
// Daemonic Battle Standard Bearer (p.113) rides them as they are; a mortal
// character rides them only with the matching Mark (`gatedByMark`, below).
const JUGGERNAUT: MountOption = {
  id: 'mount-juggernaut', name: 'Juggernaut of Khorne', nameEs: 'Devastador de Khorne',
  points: 70, statLine: JUGGERNAUT_STATS, specialRules: ['Impact hits'],
}
const DISC_OF_TZEENTCH: MountOption = {
  id: 'mount-disc', name: 'Disc of Tzeentch', nameEs: 'Disco de Tzeentch',
  points: 15, statLine: DISC_STATS, specialRules: ['Flying'],
}
const STEED_OF_SLAANESH: MountOption = {
  id: 'mount-steed-of-slaanesh', name: 'Steed of Slaanesh', nameEs: 'Corcel de Slaanesh',
  points: 15, statLine: STEED_OF_SLAANESH_STATS,
}
const BEAST_OF_NURGLE: MountOption = {
  id: 'mount-beast-of-nurgle', name: 'Beast of Nurgle', nameEs: 'Bestia de Nurgle',
  points: 75, statLine: BEAST_OF_NURGLE_STATS, statNotes: BEAST_OF_NURGLE_NOTES,
}
const gatedByMark = (mount: MountOption, markId: string, god: string): MountOption => ({
  ...mount,
  requiresOption: markId,
  specialRules: [`Daemonic mount of ${god} (requires the Mark of ${god})`, ...(mount.specialRules ?? [])],
})
const JUGGERNAUT_MOUNT = gatedByMark(JUGGERNAUT, 'mark-khorne', 'Khorne')
const DISC_OF_TZEENTCH_MOUNT = gatedByMark(DISC_OF_TZEENTCH, 'mark-tzeentch', 'Tzeentch')
const STEED_OF_SLAANESH_MOUNT = gatedByMark(STEED_OF_SLAANESH, 'mark-slaanesh', 'Slaanesh')
const BEAST_OF_NURGLE_MOUNT = gatedByMark(BEAST_OF_NURGLE, 'mark-nurgle', 'Nurgle')

/** Mounts a generic Chaos lord/hero/champion (and the BSB) may ride: the Chaos
 *  Steed plus every daemonic mount (each gated to its Mark via requiresOption). */
const CHAOS_CHARACTER_MOUNTS: MountOption[] = [
  CHAOS_STEED_MOUNT, JUGGERNAUT_MOUNT, DISC_OF_TZEENTCH_MOUNT, STEED_OF_SLAANESH_MOUNT, BEAST_OF_NURGLE_MOUNT,
]
/** Sorcerer mounts: as above but no Juggernaut — Khorne has no sorcerers (p.101). */
const CHAOS_SORCERER_MOUNTS: MountOption[] = [
  CHAOS_STEED_MOUNT, DISC_OF_TZEENTCH_MOUNT, STEED_OF_SLAANESH_MOUNT, BEAST_OF_NURGLE_MOUNT,
]

// --- Fixed (non-selectable) named mounts baked into a special character's points.
//     Display-only profiles parsed from the "(M.. WS.. S.. T.. I.. A..)" rule text. ---
const HOUND_OF_KHORNE_PROFILE: ProfileBlock = {
  name: 'Hound of Khorne', nameEs: 'Mastín de Khorne',
  statLine: { M: 8, WS: 6, S: 6, T: 5, I: 10, A: 4 },
  specialRules: ['Daemonic mount of Khorne'],
}
const WSORAYCH_PROFILE: ProfileBlock = {
  name: "W'Soraych, the Apocalypse Steed", nameEs: 'W\'Soraych, el Corcel del Apocalipsis',
  statLine: { M: 12, WS: 6, S: 5, T: 4, I: 6, A: 3 },
  specialRules: ['Barded'],
}
const MORDREK_STEED_PROFILE: ProfileBlock = {
  name: 'Barded Chaos Steed', nameEs: 'Corcel del Caos con Barda',
  statLine: { M: 8, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 1, Ld: 5 },
  specialRules: ['Barded (1+ armour save)'],
}
const BLOODGREED_PROFILE: ProfileBlock = {
  name: 'Bloodgreed, Chaos Hound', nameEs: 'Fauces Sangrientas, Mastín del Caos',
  statLine: { M: 6, WS: 6, S: 6, T: 5, W: 3, A: 3 },
}

// Mark of Chaos upgrades for characters (Reino del Caos pp.56-57 for the
// effects, p.100/104 for the per-model points). A model may bear only ONE Mark
// (p.56), so all four share `exclusiveGroup: 'mark'`. Sorcerers take their own
// variants, SORCERER_MARKS below.
const MARK_KHORNE: EquipmentOption = {
  id: 'mark-khorne', name: 'Mark of Khorne', pointsPerModel: 45, exclusiveGroup: 'mark',
  description:
    'Frenzy, plus free Chaos Armour (4+ save; combines with shield and mount, does not count against the magic-item limit, and does not reduce movement). Khorne has no sorcerers — a wizard may not take this Mark.',
  descEs:
    'Furia Asesina y Armadura del Caos gratuita (salvación 4+; se combina con escudo y montura, no cuenta para el límite de objetos mágicos ni reduce el movimiento). Khorne no tiene hechiceros — un mago no puede llevar esta Marca.',
}
const MARK_NURGLE: EquipmentOption = {
  id: 'mark-nurgle', name: 'Mark of Nurgle', pointsPerModel: 40, exclusiveGroup: 'mark',
  description:
    '+1 Toughness (Champion → T5; Hero/Lord → T6).',
  descEs:
    '+1 a la Resistencia (Paladín → R5; Héroe/Comandante → R6).',
}
const MARK_SLAANESH: EquipmentOption = {
  id: 'mark-slaanesh', name: 'Mark of Slaanesh', pointsPerModel: 35, exclusiveGroup: 'mark',
  description:
    'Immune to psychology and never flees close combat — peels off from a fleeing unit to keep fighting.',
  descEs:
    'Inmune a la psicología y nunca huye del combate cuerpo a cuerpo — se separa de una unidad que huya para seguir luchando.',
}
const MARK_TZEENTCH: EquipmentOption = {
  id: 'mark-tzeentch', name: 'Mark of Tzeentch', pointsPerModel: 10, exclusiveGroup: 'mark',
  description:
    'Once per battle, re-roll one dice that affects him directly (armour save, to-hit, or a characteristic test), adding or subtracting 1 from the result. A re-roll may not itself be re-rolled.',
  descEs:
    'Una vez por batalla, repite una tirada que le afecte directamente (salvación por armadura, impactar o un chequeo de atributo), sumando o restando 1 al resultado. Una tirada repetida no puede volver a repetirse.',
}

// A Chaos Sorcerer's Mark is free: "No deben invertirse puntos adicionales para ello, pues su
// coste está incluido en el valor básico" (printed p.101 = PDF 103; p.56 says the same). Its
// effects differ from the warriors' (the p.101 table) and Khorne is not on it. The ids stay the
// warriors' so the daemonic-mount gates and the god-character requirements read one Mark id.
const sorcererMark = (mark: EquipmentOption, description: string, descEs: string): EquipmentOption =>
  ({ ...mark, pointsPerModel: 0, description, descEs })
const SORCERER_MARKS: EquipmentOption[] = [
  sorcererMark(MARK_NURGLE,
    'No lower-level wizard within 15cm of him may cast spells. Included in his points.',
    'Ningún hechicero de nivel inferior situado a 15 cm o menos puede lanzar hechizos. Incluida en su coste en puntos.'),
  sorcererMark(MARK_SLAANESH,
    'No enemy within 30cm may shoot at him or cast spells on him. Included in his points.',
    'Ningún enemigo situado a 30 cm o menos puede dispararle ni lanzarle hechizos. Incluida en su coste en puntos.'),
  sorcererMark(MARK_TZEENTCH,
    'Re-roll one dice, adding or subtracting 1 from the result. Included in his points.',
    'Repite una tirada, sumando o restando 1 al resultado. Incluida en su coste en puntos.'),
]

// Chaos Sorcerer level upgrades — Hechicero (L1) 84 → Paladín Hechicero (L2) 166 →
// Maestro Hechicero (L3) 240 → Gran Hechicero (L4) 356.
// Deltas from L1: +82 / +156 / +272 (Reino del Caos p.101).
//
// OLD-37 — each level has its OWN profile in the p.101 table (M in cm; 10cm → 4"):
//   Hechicero          10 6 6 4 5 1 7 2  9   (the unit's base statLine)
//   Paladín Hechicero  10 6 6 5 5 2 7 2  9
//   Maestro Hechicero  10 6 6 5 5 3 8 3  9
//   Gran Hechicero     10 6 6 5 5 4 9 4 10
const CHAOS_WIZARD_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Sorcerer Champion)', pointsPerModel: 82, magicItemSlotsDelta: 1, statLine: statline({ WS: 6, BS: 6, S: 5, T: 5, W: 2, I: 7, A: 2, Ld: 9 }) },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Master Sorcerer)', pointsPerModel: 156, magicItemSlotsDelta: 2, statLine: statline({ WS: 6, BS: 6, S: 5, T: 5, W: 3, I: 8, A: 3, Ld: 9 }) },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Great Sorcerer)', pointsPerModel: 272, magicItemSlotsDelta: 3, statLine: statline({ WS: 6, BS: 6, S: 5, T: 5, W: 4, I: 9, A: 4, Ld: 10 }) },
]

// Beast Shaman level upgrades — Shaman (L1) 68 → Paladín (L2) 134 →
// Maestro (L3) 225 → Gran Shaman (L4) 336.
// Deltas from L1: +66 / +157 / +268 (Reino del Caos pp.106-107).
//
// OLD-37 — each level has its OWN profile in the p.107 table (M in cm; 10cm → 4"):
//   Shaman          10 4 3 3 5 2 4 1 7   (the unit's base statLine)
//   Paladín Shaman  10 4 3 4 5 3 4 1 7
//   Maestro Shaman  10 4 3 4 5 4 5 2 7
//   Gran Shaman     10 4 3 4 5 5 6 3 8
const BEAST_SHAMAN_LEVELS: EquipmentOption[] = [
  { id: 'wizard-l2', name: 'Wizard Level 2 (Shaman Champion)', pointsPerModel: 66, magicItemSlotsDelta: 1, statLine: statline({ WS: 4, BS: 3, S: 4, T: 5, W: 3, I: 4, A: 1, Ld: 7 }) },
  { id: 'wizard-l3', name: 'Wizard Level 3 (Master Shaman)', pointsPerModel: 157, magicItemSlotsDelta: 2, statLine: statline({ WS: 4, BS: 3, S: 4, T: 5, W: 4, I: 5, A: 2, Ld: 7 }) },
  { id: 'wizard-l4', name: 'Wizard Level 4 (Great Shaman)', pointsPerModel: 268, magicItemSlotsDelta: 3, statLine: statline({ WS: 4, BS: 3, S: 4, T: 5, W: 5, I: 6, A: 3, Ld: 8 }) },
]

// Maestro de la Hechicería (Reino del Caos p.68): a Daemonic Reward that makes the daemon "un
// Hechicero de cualquier nivel de magia por un coste de 50 puntos por nivel, hasta un nivel
// máximo de cuatro". The Lord of Change's own pages (pp.86, 112) give him no magic for his 525.
const MASTER_OF_SORCERY: EquipmentOption[] = [1, 2, 3, 4].map((level) => ({
  id: `master-of-sorcery-${level}`,
  name: `Master of Sorcery (Level ${level})`,
  pointsPerModel: 50 * level,
  flat: true,
  exclusiveGroup: 'master-of-sorcery',
  makesWizard: true,
}))

/** The units a Daemonic Paladin or Battle Standard Bearer of each god may lead (Reino del Caos pp.113-117). */
const DAEMON_REGIMENTS = {
  Khorne: ['ch-bloodletters', 'ch-bloodletters-juggernaut'],
  Nurgle: ['ch-plaguebearers', 'ch-plague-riders'],
  Tzeentch: ['ch-pink-horrors'],
  Slaanesh: ['ch-daemonettes', 'ch-mounted-daemonettes'],
}

/** The daemon regiments that ride: "Must ride its god's steed if its unit does" (pp.113-117). */
const MOUNTED_DAEMONS = ['ch-bloodletters-juggernaut', 'ch-plague-riders', 'ch-mounted-daemonettes']
const daemonSteeds = (mounts: readonly MountOption[], leads: string[]): MountOption[] =>
  mounts.map((m) => ({ ...m, withRegiments: { ids: leads.filter((id) => MOUNTED_DAEMONS.includes(id)) } }))

/** Who may form a warlord's host (Reino del Caos pp.100-117). The Grey Infernal (pp.118-120) are allies, in nobody's host. */
const WARRIOR_HOST = [
  'ch-warriors', 'ch-knights', 'ch-swords-of-chaos-warriors', 'ch-swords-of-chaos-knights', 'ch-marauders',
  'ch-marauder-horsemen', 'ch-hounds', 'ch-ogres', 'ch-chariot', 'ch-marauder-chariot',
]
const BEAST_HOST = [
  'ch-gors', 'ch-ungors', 'ch-bestigors', 'ch-minotaurs', 'ch-beast-hounds', 'ch-khazrak-hounds', 'ch-beast-chariot',
  // A unit's Paladín is part of it.
  'ch-beast-champion', 'ch-beast-hound-keeper', 'ch-bestigor-champion',
]
const DAEMON_HOST = {
  Khorne: [...DAEMON_REGIMENTS.Khorne, 'ch-khorne-hounds', 'ch-bloodletter-champion', 'ch-daemon-bsb'],
  Nurgle: [...DAEMON_REGIMENTS.Nurgle, 'ch-nurglings', 'ch-beasts-of-nurgle', 'ch-plaguebearer-champion', 'ch-daemon-bsb-nurgle'],
  Tzeentch: [...DAEMON_REGIMENTS.Tzeentch, 'ch-flamers', 'ch-pink-horror-champion', 'ch-daemon-bsb-tzeentch'],
  Slaanesh: [...DAEMON_REGIMENTS.Slaanesh, 'ch-fiends-of-slaanesh', 'ch-daemonette-champion', 'ch-daemon-bsb-slaanesh'],
}
const ANY_DAEMONS = Object.values(DAEMON_HOST).flat()
/** A daemon lord may also take Spawn: "en la hueste de cualquier Señor Demonio" (p.113). For the others they are allies (p.120). */
const withSpawn = (daemons: string[]) => [...daemons, 'ch-chaos-spawn']
const DAEMON_LORDS = [
  'ch-bloodthirster', 'ch-lord-of-change', 'ch-great-unclean-one', 'ch-keeper-of-secrets', 'ch-daemon-prince',
  'ch-amon-chakai', 'ch-azazel',
]

const units: UnitProfile[] = [
  // ===================================================================
  // CHARACTERS (0-50%)
  // ===================================================================

  // ----- Warriors of Chaos (Reino del Caos pp.74, 100-102) -----
  {
    id: 'ch-lord',
    name: 'Chaos Lord',
    nameEs: 'Comandante del Caos',
    role: 'character',
    pointsPerModel: 255,
    statLine: statline({ WS: 9, BS: 9, S: 5, T: 5, W: 3, I: 9, A: 5, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: WARRIOR_HOST },
    canBeGeneral: true,
    options: [
      ...CHAOS_CHARACTER_WEAPONS,
      SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3, CHAOS_ARMOUR_10,
      MARK_KHORNE, MARK_NURGLE, MARK_SLAANESH, MARK_TZEENTCH,
    ],
    mounts: CHAOS_CHARACTER_MOUNTS,
    specialRules: ['May ride a Chaos Steed or a daemonic mount matching its Mark'],
  },
  {
    id: 'ch-hero',
    name: 'Chaos Hero',
    nameEs: 'Héroe del Caos',
    role: 'character',
    pointsPerModel: 163,
    statLine: statline({ WS: 8, BS: 8, S: 5, T: 5, W: 2, I: 8, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    warband: { units: WARRIOR_HOST },
    canBeGeneral: true,
    options: [
      ...CHAOS_CHARACTER_WEAPONS,
      SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3, CHAOS_ARMOUR_10,
      MARK_KHORNE, MARK_NURGLE, MARK_SLAANESH, MARK_TZEENTCH,
    ],
    mounts: CHAOS_CHARACTER_MOUNTS,
    specialRules: ['May ride a Chaos Steed or a daemonic mount matching its Mark'],
  },
  {
    id: 'ch-champion',
    name: 'Chaos Champion',
    nameEs: 'Paladín del Caos',
    role: 'character',
    pointsPerModel: 61,
    statLine: statline({ WS: 7, BS: 7, S: 5, T: 4, W: 1, I: 7, A: 3, Ld: 9 }),
    isCharacter: true,
    characterRank: 'champion',
    warband: { units: WARRIOR_HOST },
    options: [
      ...CHAOS_CHARACTER_WEAPONS,
      SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3, CHAOS_ARMOUR_10,
      MARK_KHORNE, MARK_NURGLE, MARK_SLAANESH, MARK_TZEENTCH,
    ],
    mounts: CHAOS_CHARACTER_MOUNTS,
    specialRules: ['May lead a regiment; may ride a Chaos Steed or a daemonic mount matching its Mark'],
  },
  {
    id: 'ch-battle-standard',
    godStandards: 'warlord',
    name: 'Chaos Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla del Caos',
    role: 'character',
    pointsPerModel: 170,
    statLine: statline({ WS: 8, BS: 7, S: 5, T: 4, W: 2, I: 7, A: 4, Ld: 9 }),
    isCharacter: true,
    characterRank: 'hero',
    warband: { units: WARRIOR_HOST },
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.102: "puede poseer un sólo objeto mágico"; "no puede ser el General del ejército".
    magicItemSlots: 1,
    canBeGeneral: false,
    options: [
      ...CHAOS_CHARACTER_WEAPONS,
      SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3, CHAOS_ARMOUR_10,
      MARK_KHORNE, MARK_NURGLE, MARK_SLAANESH, MARK_TZEENTCH,
    ],
    mounts: CHAOS_CHARACTER_MOUNTS,
    specialRules: ['0-1 Army Battle Standard', 'May carry one magic standard', 'May ride a Chaos Steed or a daemonic mount matching its Mark'],
  },

  // ----- Chaos Sorcerer (Hechiceros del Caos, Reino del Caos pp.75, 101) -----
  {
    id: 'ch-sorcerer',
    name: 'Chaos Sorcerer',
    nameEs: 'Hechicero del Caos',
    role: 'character',
    pointsPerModel: 84,
    statLine: statline({ WS: 6, BS: 6, S: 4, T: 5, W: 1, I: 7, A: 2, Ld: 9 }),
    isCharacter: true,
    characterRank: 'wizard1',
    warband: { units: WARRIOR_HOST },
    lores: ['tzeentch', 'nurgle', 'slaanesh', 'dark'],
    canBeGeneral: true,
    options: [
      ...CHAOS_WIZARD_LEVELS,
      // Printed p.101: the same six weapons as the warrior characters.
      ...CHAOS_CHARACTER_WEAPONS,
      CHAOS_ARMOUR_10,
      ...SORCERER_MARKS,
    ],
    mounts: CHAOS_SORCERER_MOUNTS,
    specialRules: ['Wizard', 'Chaos Magic or Dark Magic', 'Khorne has no sorcerers', 'May ride a Chaos Steed or a daemonic mount matching its Mark'],
  },

  // ----- Beastman Lords & Shamans (Hombres Bestia, Reino del Caos pp.77, 106-107) -----
  {
    id: 'ch-beastlord',
    name: 'Beastlord',
    nameEs: 'Señor de los Hombres Bestia',
    role: 'character',
    pointsPerModel: 200,
    statLine: statline({ M: 4, WS: 7, BS: 6, S: 4, T: 5, W: 4, I: 6, A: 4, Ld: 9 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: BEAST_HOST },
    canBeGeneral: true,
    // p.106: "Escudo (+1), Armadura Ligera (+2) o Armadura Pesada (+3)".
    options: [...BEAST_CHARACTER_WEAPONS, SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3],
    specialRules: ['Beast'],
  },
  {
    id: 'ch-beast-chieftain',
    name: 'Beastman Chieftain',
    nameEs: 'Héroe Hombre Bestia',
    role: 'character',
    pointsPerModel: 130,
    statLine: statline({ M: 4, WS: 6, BS: 5, S: 4, T: 5, W: 3, I: 5, A: 3, Ld: 8 }),
    isCharacter: true,
    characterRank: 'hero',
    warband: { units: BEAST_HOST },
    canBeGeneral: true,
    // p.106: "Escudo (+1), Armadura Ligera (+2) o Armadura Pesada (+3)".
    options: [...BEAST_CHARACTER_WEAPONS, SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3],
    specialRules: ['Beast'],
  },
  {
    id: 'ch-beast-shaman',
    name: 'Beastman Shaman',
    nameEs: 'Shaman Hombre Bestia',
    role: 'character',
    pointsPerModel: 68,
    statLine: statline({ M: 4, WS: 4, BS: 3, S: 3, T: 5, W: 2, I: 4, A: 1, Ld: 7 }),
    isCharacter: true,
    characterRank: 'wizard1',
    warband: { units: BEAST_HOST },
    lores: ['tzeentch', 'nurgle', 'slaanesh', 'dark'],
    options: BEAST_SHAMAN_LEVELS,
    specialRules: ['Wizard', 'Uses the three Chaos spell decks or Dark Magic', 'Beast'],
  },
  {
    id: 'ch-beast-battle-standard',
    godStandards: 'any',
    name: 'Beastman Battle Standard Bearer',
    nameEs: 'Portaestandarte de Batalla Hombre Bestia',
    role: 'character',
    pointsPerModel: 125,
    statLine: statline({ M: 4, WS: 6, BS: 4, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 7 }),
    isCharacter: true,
    characterRank: 'hero',
    warband: { units: BEAST_HOST },
    canBeBSB: true,
    isBSB: true,
    max: 1,
    // p.107: "puede poseer un sólo objeto mágico"; "no puede ser el General del ejército".
    magicItemSlots: 1,
    canBeGeneral: false,
    // p.107: same armour list as the Beastman warlords, heavy armour included.
    options: [SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3],
    specialRules: ['0-1 Army Battle Standard', 'Beast', 'May carry one magic standard'],
  },
  // OLD-80: the Paladín Hombre Bestia, officer of the Beastman host (printed pp.108-110, row
  // "10 5 4 4 4 2 4 2 7" read on the p.110 scan). He "puede poseer un objeto mágico", so he is a
  // champion-rank character, like the Chaos Champion. 60 points with Gors, Ungors or Chaos Hounds.
  // With Gors and Ungors he is "armado y equipado exactamente igual que el resto del regimiento"
  // (p.108). With Chaos Hounds he buys his own kit (p.110), so that is an entry of its own.
  {
    id: 'ch-beast-champion',
    name: 'Beastman Champion',
    nameEs: 'Paladín Hombre Bestia',
    role: 'character',
    pointsPerModel: 60,
    statLine: statline({ M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 2, I: 4, A: 2, Ld: 7 }),
    isCharacter: true,
    characterRank: 'champion',
    // OLD-80, pp.108-110: each of these units "puede estar al mando de un Paladín Hombre Bestia".
    leads: ['ch-gors', 'ch-ungors'],
    takesRegimentKit: true,
    specialRules: ['Beast', 'Leads a unit of Gors or Ungors, equipped like his unit'],
  },
  {
    id: 'ch-beast-hound-keeper',
    name: 'Beastman Champion with Hounds',
    nameEs: 'Paladín Hombre Bestia con Mastines',
    role: 'character',
    pointsPerModel: 60,
    statLine: statline({ M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 2, I: 4, A: 2, Ld: 7 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['ch-beast-hounds', 'ch-khazrak-hounds'],
    options: [...BEAST_CHARACTER_WEAPONS, SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3],
    specialRules: ['Beast', 'Leads a unit of Beastman-host Chaos Hounds'],
  },
  // p.109: the Bestigors' Paladín costs 65 and carries their halberd and heavy armour. Only
  // one Bestigor unit may be fielded, so only one of him.
  {
    id: 'ch-bestigor-champion',
    name: 'Bestigor Champion',
    nameEs: 'Paladín Hombre Bestia de los Bestigors',
    role: 'character',
    pointsPerModel: 65,
    statLine: statline({ M: 4, WS: 5, BS: 4, S: 4, T: 4, W: 2, I: 4, A: 2, Ld: 7 }),
    isCharacter: true,
    characterRank: 'champion',
    leads: ['ch-bestigors'],
    takesRegimentKit: true,
    max: 1,
    specialRules: ['Beast', 'Leads the Bestigors', 'Halberd & heavy armour (5+ save)'],
  },

  // ===================================================================
  // SPECIAL CHARACTERS (0-1 each — Paladines del Caos)
  // ===================================================================
  {
    // Paladines del Caos p.28: M10→4", on Mastín de Khorne M20→8"
    // 570 pts total. Mounted on Hound of Khorne (daemonic mount).
    // Cavalry movement = mount's M = 8.
    id: 'ch-arbaal',
    godMark: 'mark-khorne',
    name: 'Arbaal the Invincible',
    nameEs: 'Arbaal el Invencible',
    role: 'character',
    pointsPerModel: 570,
    statLine: statline({ M: 8, WS: 9, BS: 8, S: 6, T: 5, W: 3, I: 8, A: 2, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: [...WARRIOR_HOST, ...DAEMON_HOST.Khorne], min: 570 },
    // Paladines del Caos p.29 (OLD-69): two Rewards and no other magic item.
    magicItemSlots: 0,
    allowedMagicItems: [],
    canBeGeneral: false,
    max: 1,
    profiles: [HOUND_OF_KHORNE_PROFILE],
    specialRules: [
      'Special character',
      'Mark of Khorne — frenzy replaced by Destructor reward',
      'Chaos armour (4+ save)',
      'Destroyer of Khorne — 2D6 Attacks',
      'Rides the Hound of Khorne (Mastín de Khorne: M8, WS6, S6, T5, I10, A4)',
      'Cannot be the army General',
      'Fixed magic items (Hound of Khorne, Destroyer of Khorne)',
    ],
  },
  {
    // Paladines del Caos p.26: M20→8", A5(6 with Many Arms reward)
    id: 'ch-dechala',
    godMark: 'mark-slaanesh',
    name: 'Dechala, the Denied One',
    nameEs: 'Dechala, la Renegada',
    role: 'character',
    pointsPerModel: 355,
    statLine: statline({ M: 8, WS: 8, BS: 7, S: 5, T: 5, W: 2, I: 10, A: 5, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: WARRIOR_HOST, min: 355 },
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character',
      'Mark of Slaanesh — immune to psychology and rout tests',
      'Chaos armour (4+ save)',
      'Dances of Slaanesh (choose one each turn)',
      'Hatred of Khorne and all Khorne-marked units',
      'A=6 with Many Arms (Muchos Brazos) reward included',
      'Fixed magic items (Elixir of Damnation, Many Arms reward)',
    ],
  },
  {
    // Paladines del Caos p.16: Archaon M10→4" on foot, rides W'Soraych the
    // Apocalypse Steed (Corcel del Apocalipsis) M30→12". Mounted M = 12.
    // 630 pts incl. the steed and his three magic items. Must be the General:
    // "Si un ejército incluye a Archaon éste será su General" (OLD-71).
    id: 'ch-archaon',
    name: 'Archaon, Lord of the End Times',
    nameEs: 'Archaon, Señor del Caos',
    role: 'character',
    pointsPerModel: 630,
    statLine: statline({ M: 12, WS: 9, BS: 9, S: 5, T: 5, W: 4, I: 9, A: 5, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: WARRIOR_HOST, min: 630, plusOneOf: [...BEAST_HOST, ...ANY_DAEMONS] },
    canBeGeneral: true,
    mustBeGeneral: true,
    max: 1,
    profiles: [WSORAYCH_PROFILE],
    specialRules: [
      'Special character',
      'Must be the army General; needs a host of 630+ pts (Warriors/Beastmen/Daemons)',
      'Mark of the Chosen (Marca del Elegido) — steals one Dark Magic spell each magic phase',
      'Rides W\'Soraych, the Apocalypse Steed (M30→12", WS6, S5, T4, I6, A3) with barding',
      'Armour of Morkar + shield → 1+ armour save',
      'Immune to psychology, cannot be broken; hates the Grand Theogonist',
      'Fixed magic items: Slayer of Kings/Matareyes (100), Armour of Morkar (70), Eye of Sheerian (60)',
    ],
  },
  {
    // Paladines del Caos p.18: M10→4". 248 pts. Cannot be the General.
    id: 'ch-aekold',
    godMark: 'mark-tzeentch',
    name: 'Aekold Helbrass',
    nameEs: 'Aekold Helbrass',
    role: 'character',
    pointsPerModel: 248,
    statLine: statline({ M: 4, WS: 8, BS: 8, S: 5, T: 5, W: 2, I: 8, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: WARRIOR_HOST, min: 248 },
    canBeGeneral: false,
    max: 1,
    specialRules: [
      'Special character',
      'Cannot be the General; needs a host of 248+ pts from the Warrior hosts',
      'Mark of Tzeentch — may re-roll one dice each battle, ±1 to the result',
      'Chaos armour → 4+ save',
      'Breath of Life — regains a wound on 4+ each Chaos turn; can even reincarnate',
      'Fixed magic items: Great Sword of the Wind (50, great weapon, erratic), Breath of Life reward (25)',
    ],
  },
  {
    // Paladines del Caos p.20: M10→4" on foot, rides a barded Chaos Steed
    // (M20→8"). Mounted M = 8. 398 pts. Fights alone; deduct from 25% allies.
    id: 'ch-mordrek',
    name: 'Count Mordrek the Damned',
    nameEs: 'Conde Mordrek el Condenado',
    role: 'character',
    pointsPerModel: 398,
    // OLD-63, p.13 and p.21: the Sword of Transformation and the Chaos Runeshield
    // are in the 398 total ("Valor incluido en el total").
    fixedMagicItems: [
      { id: 'mi-sword-of-transformation', included: true },
      { id: 'mi-chaos-runeshield', included: true },
    ],
    // Eternal Damnation randomises WS/S/T/A each turn — representative values shown.
    statLine: statline({ M: 8, WS: 7, BS: 9, S: 5, T: 5, W: 3, I: 9, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    // Paladines del Caos p.21 (OLD-69): the Sword, the Runeshield and the Reward Eternal
    // Damnation, "no puede poseer otros". The Reward is not a pool item.
    magicItemSlots: 2,
    allowedMagicItems: [],
    canBeGeneral: false,
    max: 1,
    profiles: [MORDREK_STEED_PROFILE],
    specialRules: [
      'Special character',
      'Cannot be the General; fights alone (independent, may not lead a unit). Deduct from the 25% allies allowance',
      'Eternal Damnation — random profile: WS 1D6+4, S 1D3+3, T 1D3+3, A 1D6+1 (re-roll one each Chaos turn)',
      'Rides a barded Chaos Steed (M20→8") → 1+ armour save',
      'No Mark of Chaos',
      'Fixed magic items: Sword of Transformation (50), Chaos Runeshield (50), Eternal Damnation reward (15)',
    ],
  },
  {
    // Paladines del Caos p.24: M10→4". 340 pts. Mark of Nurgle raises T 5→6.
    // Can be the General only if the host is all Chaos Barbarians.
    id: 'ch-valnir',
    godMark: 'mark-nurgle',
    name: 'Valnir the Reaper',
    nameEs: 'Valnir el Segador',
    role: 'character',
    pointsPerModel: 340,
    statLine: statline({ M: 4, WS: 8, BS: 8, S: 5, T: 6, W: 2, I: 8, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: WARRIOR_HOST, min: 340 },
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character',
      'Needs a host of 340+ pts from the Warrior hosts; may be General only if the host is all Chaos Barbarians',
      'Mark of Nurgle — Toughness raised to 6 (already in profile)',
      'Chaos armour → 4+ save',
      'Immune to fear, terror and panic; he causes fear; hates all living enemies (not Undead/Daemons)',
      'Wind of Pestilence — infect one enemy unit at the start of battle (1D6 effect)',
      'Fixed magic items: Soul Reaper great flail (50, +2 S, grows in combat), Regeneration reward (50)',
    ],
  },
  {
    // Paladines del Caos p.32: Egrimm M10→4" on foot. 521 pts. Level 4 wizard.
    // "Egrimm monta sobre el Dragón Baudros" (M15→6", +625): he always rides
    // it, so the mount is required (owner decision, 2026-12-18).
    id: 'ch-egrimm',
    godMark: 'mark-tzeentch',
    name: 'Egrimm van Horstmann',
    nameEs: 'Egrimm van Horstmann',
    role: 'character',
    pointsPerModel: 521,
    statLine: statline({ M: 4, WS: 6, BS: 6, S: 5, T: 5, W: 4, I: 9, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard4',
    warband: { units: WARRIOR_HOST, min: 521 },
    // Paladines del Caos p.33 (OLD-69): Rune Sword, Familiar, Skull of Katam and a Reward,
    // all in the 521; no other magic item.
    magicItemSlots: 0,
    allowedMagicItems: [],
    lores: ['tzeentch', 'battle', 'dark'],
    canBeGeneral: true,
    max: 1,
    mountRequired: true,
    mounts: [
      {
        id: 'mount-baudros', name: 'Baudros, the Two-Headed Chaos Dragon',
        nameEs: 'Baudros, el Dragón del Caos de Dos Cabezas',
        points: 625,
        statLine: { M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 7, I: 6, A: 8, Ld: 8 },
        specialRules: ['Large target', 'Causes terror', 'Flying', 'Two heads', 'Breath weapon'],
      },
    ],
    specialRules: [
      'Special character',
      'May be the General; needs a host of 521+ pts from the Chaos Warrior hosts',
      'Great Wizard (Level 4) — 4 spells from Tzeentch, Battle Magic or Dark Magic',
      'Mark of Tzeentch — re-roll one dice each battle, ±1',
      'Chaos armour → 4+ save',
      'Always rides the two-headed Chaos Dragon Baudros (+625 pts; M15→6", WS6 S7 T7 W7 I6 A8, breath weapon; deduct from 25% allies)',
      'Strong-Minded — takes Ld tests on 3D6, keep the two lowest',
      'Fixed magic items: Chaos Runesword (45), Chaos Familiar (50), Skull of Katam (35), Cunning of Tzeentch reward (20)',
    ],
  },
  {
    // Paladines del Caos p.34: fielded as a MONSTER. M15→6". 320 pts.
    // Part of the Grey Infernal — deduct from the 25% allies allowance.
    id: 'ch-scyla',
    name: 'Scyla Anfinngrim',
    nameEs: 'Scyla Anfinngrim',
    role: 'monster',
    pointsPerModel: 320,
    statLine: statline({ M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 4, I: 3, A: 6, Ld: 8 }),
    isSpecialCharacter: true,
    canBeGeneral: false,
    max: 1,
    specialRules: [
      'Special character — Chaos Spawn (Engendro del Caos), fielded as a monster',
      'Cannot be the General; deduct from the 25% allies allowance (Grey Infernal)',
      'Iron-Hard Skin — unmodifiable 4+ armour save (no Strength modifier)',
      'Causes fear',
      'Collar of Khorne — destroys magic weapons and dispels spells that strike him (4+)',
      'Lord of Scyla — one character is named his master; deploy within 15cm of him; if the master dies or leaves the field he follows the Chaos Spawn rules (same profile)',
    ],
  },
  {
    // Paladines del Caos p.36: Greater Daemon of Tzeentch. M20→8". 855 pts.
    id: 'ch-amon-chakai',
    godMark: 'mark-tzeentch',
    name: "Amon 'Chakai, Lord of Change",
    nameEs: "Amon 'Chakai, Señor de la Transformación",
    role: 'character',
    pointsPerModel: 855,
    statLine: statline({ M: 8, WS: 9, BS: 9, S: 7, T: 7, W: 8, I: 9, A: 6, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard4',
    warband: { units: withSpawn(DAEMON_HOST.Tzeentch), min: 855 },
    lores: ['tzeentch', 'dark', 'battle'],
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character — Greater Daemon of Tzeentch',
      'May be the General; needs a Tzeentch daemonic host of 855+ pts',
      'Flies; causes terror; daemonic aura ward save',
      'Master of Sorcery (Level 5) — steals 5 spells from Tzeentch, Dark Magic or Battle Magic',
      'Hatred of Nurgle (daemons, Marked models and Nurgle-led units)',
      'Fixed rewards: All-Seeing Eye (50), Hand of Destiny (30), Master of Sorcery (250)',
    ],
  },
  {
    // Paladines del Caos p.40: Daemon Prince of Slaanesh. M15→6". 570 pts.
    id: 'ch-azazel',
    godMark: 'mark-slaanesh',
    name: 'Azazel, Prince of Damnation',
    nameEs: 'Azazel, Príncipe de la Condenación',
    role: 'character',
    pointsPerModel: 570,
    // A6 base, 7 with the Giant Claw extra attack.
    statLine: statline({ M: 6, WS: 7, BS: 7, S: 6, T: 5, W: 5, I: 9, A: 6, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard2',
    warband: { units: withSpawn(DAEMON_HOST.Slaanesh), min: 570 },
    lores: ['slaanesh'],
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Special character — Daemon Prince of Slaanesh',
      'May be the General; needs a Slaanesh daemonic host of 570+ pts',
      'Flies; causes terror; Mark of Slaanesh (immune to psychology, but can be made to flee by his wings)',
      'Giant Claw — +1 Attack at S8 causing 1D3 wounds (A 6→7)',
      'Dark Halo — unmodifiable 4+ ward save',
      'Forked Tail — negate one enemy attack each combat',
      'Master of Sorcery (Level 2) — Slaanesh spells',
      'Fixed rewards: Tempter (50), Master of Sorcery (100), Infernal Sword (50)',
    ],
  },
  {
    // Paladines del Caos p.42: Beastman Chieftain. M10→4". 165 + Bloodgreed
    // hound 75 = 240 pts. May be the General.
    id: 'ch-khazrak',
    name: 'Khazrak the One-Eye',
    nameEs: 'Khazrak el Tuerto',
    role: 'character',
    pointsPerModel: 240,
    statLine: statline({ M: 4, WS: 6, BS: 5, S: 5, T: 5, W: 3, I: 5, A: 3, Ld: 8 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: BEAST_HOST, min: 240 },
    // Paladines del Caos p.43 (OLD-69): one item, the Scourge, and no other.
    magicItemSlots: 0,
    allowedMagicItems: [],
    canBeGeneral: true,
    max: 1,
    profiles: [BLOODGREED_PROFILE],
    specialRules: [
      'Special character — Beastman Warlord',
      'May be the General; needs a Beastmen host of 240+ pts incl. a unit of Chaos Hounds',
      'Heavy armour + sword → 5+ save',
      'Accompanied by his Chaos Hound Bloodgreed (Fauces Sangrientas, 75 pts: M15→6", WS6 S6 T5 W3 A3)',
      'Fixed magic item: Azote (whip, 25) — extra −1 to enemy armour saves; may strike any model in the enemy unit',
    ],
  },
  {
    // Paladines del Caos p.44: Beastman Warlord on a Tuskgor chariot. Gorthor
    // M10→4", chariot drawn by two Tuskgors (M18→7"). 510 + chariot 110 = 620.
    // Always the General. Also a Level 3 Shaman.
    id: 'ch-gorthor',
    name: 'Gorthor the Beastlord',
    nameEs: 'Gorthor el Cruel',
    role: 'character',
    pointsPerModel: 620,
    statLine: statline({ M: 7, WS: 6, BS: 4, S: 4, T: 5, W: 4, I: 5, A: 4, Ld: 10 }),
    isCharacter: true,
    characterRank: 'wizard3',
    warband: { units: BEAST_HOST, min: 400 },
    lores: ['tzeentch', 'nurgle', 'slaanesh', 'dark'],
    canBeGeneral: true,
    // Paladines del Caos p.44 (OLD-73): "Si se incluye a Gorthor siempre será el General."
    mustBeGeneral: true,
    max: 1,
    profiles: [
      // OLD-33 — Paladines del Caos printed p.44 = PDF 46: "CARRUAJE – – – 7 7 3 1 – –"
      { name: 'Tuskgor Chariot', nameEs: 'Carro de Tuskgors', statLine: { S: 7, T: 7, W: 3, I: 1 }, specialRules: ['Scythed', 'Impact hits'] },
      { name: '2 Tuskgors', nameEs: '2 Tuskgors', statLine: { M: 7, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 2, A: 1, Ld: 3 }, specialRules: ['4+ armour save'] },
    ],
    specialRules: [
      'Special character — Beastman Warlord; always the army General',
      'Needs a Beastmen host of 400+ pts',
      'Rides a scythed Tuskgor chariot (110 pts: S7 T7 W3; drawn by two Tuskgors M18→7", driven by Bagrar)',
      'Master Shaman (Level 3) — 3 spells from the Chaos decks or Dark Magic',
      'Beastlord — Beastmen regiments within 30cm are immune to the effects of animosity/indiscipline',
      'Fixed magic items: Impaler great lance (60, +2 S on the charge, slays on 4+), Skull of Mugrar (50), Mantle of the Beastlord (50)',
    ],
  },

  // ===================================================================
  // REGIMENTS (25%+)
  // ===================================================================

  // ----- Warriors of Chaos host (Reino del Caos pp.103-104) -----
  {
    id: 'ch-warriors',
    godStandards: 'warlord',
    name: 'Chaos Warriors',
    nameEs: 'Guerreros del Caos',
    role: 'regiment',
    pointsPerModel: 24,
    statLine: statline(),
    minSize: 5,
    options: [CHAOS_ARMOUR_7, ...CHAOS_WARRIOR_WEAPONS, SHIELD_1],
    // p.103: standard bearer and musician "por el mismo valor en puntos que un guerrero
    // normal, no debe invertirse ningún punto adicional".
    commandGroup: { timesModelCost: 1 },
    specialRules: ['Heavy armour & hand weapon (5+ save)', 'May carry a magic standard', 'May take a Mark of Chaos'],
  },
  {
    // Cavalry: use mount M. Corcel del Caos M20cm → 8".
    // +14pts/model Chaos Armour (p.103). 66 pts base.
    id: 'ch-knights',
    godStandards: 'warlord',
    name: 'Chaos Knights',
    nameEs: 'Caballeros del Caos',
    role: 'regiment',
    pointsPerModel: 66,
    statLine: statline({ M: 4, A: 2 }),
    mount: { name: 'Barded Chaos Steed', nameEs: 'Corcel del Caos con Barda', statLine: CHAOS_STEED_STATS },
    minSize: 5,
    options: [CHAOS_ARMOUR_14],
    commandGroup: { timesModelCost: 1 }, // p.103, as Chaos Warriors
    specialRules: [
      'Heavy armour, shield, cavalry lance & sword (2+ save)',
      'Barded Chaos Steed (Corcel del Caos, M8)',
      'May carry a magic standard',
      'May take a Mark of Chaos',
    ],
  },
  // Paladines del Caos printed p.17 (OLD-71): with Archaon, one regiment of Chaos
  // Warriors or Chaos Knights of his host may be the Swords of Chaos, "+2 puntos por
  // miniatura si es un Guerrero del Caos, y +4 puntos por miniatura si es un Caballero
  // del Caos". A variant of each regiment at the higher price, so the surcharge lands in
  // Regiments and the command group (one model, p.103) carries it; one of the two (unitGroupCaps), only
  // with Archaon (dependencies).
  {
    id: 'ch-swords-of-chaos-warriors',
    godStandards: 'warlord',
    name: 'Swords of Chaos (Chaos Warriors)',
    nameEs: 'Espadas del Caos (Guerreros del Caos)',
    role: 'regiment',
    pointsPerModel: 26,
    statLine: statline(),
    minSize: 5,
    options: [CHAOS_ARMOUR_7, ...CHAOS_WARRIOR_WEAPONS, SHIELD_1],
    commandGroup: { timesModelCost: 1 }, // p.103, as Chaos Warriors
    specialRules: [
      'Heavy armour & hand weapon (5+ save)',
      'May carry a magic standard',
      'May take a Mark of Chaos',
      "Swords of Chaos: Archaon's own regiment (+2 pts per Warrior); hate all enemies",
    ],
  },
  {
    id: 'ch-swords-of-chaos-knights',
    godStandards: 'warlord',
    name: 'Swords of Chaos (Chaos Knights)',
    nameEs: 'Espadas del Caos (Caballeros del Caos)',
    role: 'regiment',
    pointsPerModel: 70,
    statLine: statline({ M: 4, A: 2 }),
    mount: { name: 'Barded Chaos Steed', nameEs: 'Corcel del Caos con Barda', statLine: CHAOS_STEED_STATS },
    minSize: 5,
    options: [CHAOS_ARMOUR_14],
    commandGroup: { timesModelCost: 1 }, // p.103, as Chaos Warriors
    specialRules: [
      'Heavy armour, shield, cavalry lance & sword (2+ save)',
      'Barded Chaos Steed (Corcel del Caos, M8)',
      'May carry a magic standard',
      'May take a Mark of Chaos',
      "Swords of Chaos: Archaon's own regiment (+4 pts per Knight); hate all enemies",
    ],
  },
  {
    id: 'ch-marauders',
    godStandards: 'warlord',
    name: 'Chaos Marauders',
    nameEs: 'Bárbaros del Caos',
    role: 'regiment',
    pointsPerModel: 12,
    statLine: statline({ WS: 4, BS: 3, S: 4, T: 3, I: 4, A: 2, Ld: 7 }),
    minSize: 5,
    options: [
      ...oneExtraWeapon(TWO_HAND_2, FLAIL_1, ADD_HAND_WEAPON_1), SHIELD_1, LIGHT_ARMOUR_2, // p.104
      // Reino del Caos printed p.104: "al mando de un Guerrero del Caos por un
      // coste de +21 puntos ... debe estar armado y equipado exactamente igual
      // que su unidad (por el mismo coste), excepto que puede estar equipado
      // con una Armadura del Caos por un coste de +10 puntos".
      {
        id: 'officer', name: 'Officer: Chaos Warrior', pointsPerModel: 21, flat: true, withUnitKit: true,
        description: OFFICER_DESC + KIT_DESC, descEs: OFFICER_DESC_ES + KIT_DESC_ES,
        profiles: [{ name: 'Chaos Warrior officer', nameEs: 'Oficial Guerrero del Caos', statLine: OFFICER_STATS }],
      },
      { id: 'officer-chaos-armour', name: 'Officer: Chaos armour', pointsPerModel: 10, flat: true, requiresOptionId: 'officer' },
    ],
    specialRules: ['Hand weapon', 'May carry a magic standard'],
  },
  {
    // Cavalry: Caballo de Guerra M20cm → 8".
    // Reino del Caos printed p.105 = PDF 107: rider "10 4 3 4 3 1 4 2 7" (BS3
    // T3, same as the Bárbaro on p.76). The only options are Flails +2/model
    // and Shields +2/model — no cavalry lance. Fast cavalry per Reglamento
    // p.23 needs a save no better than 5+, so shields (4+) take it away.
    id: 'ch-marauder-horsemen',
    godStandards: 'warlord',
    name: 'Marauder Horsemen',
    nameEs: 'Jinetes Bárbaros del Caos',
    role: 'regiment',
    pointsPerModel: 31,
    statLine: statline({ M: 4, WS: 4, BS: 3, S: 4, T: 3, I: 4, A: 2, Ld: 7 }),
    mount: { name: 'Warhorse', nameEs: 'Caballo de Guerra', statLine: { M: 8, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 5 } },
    minSize: 5,
    options: [
      FLAIL_2, SHIELD_2,
      // Reino del Caos printed p.105: "al mando de un Caballero del Caos por un
      // coste de +50 puntos, incluido el coste de su Corcel del Caos y su
      // Armadura Ligera. Debe estar armado y equipado exactamente igual que su
      // unidad, excepto que puede estar equipado con una Armadura del Caos por
      // un coste de +16 puntos".
      {
        id: 'officer', name: 'Officer: Chaos Knight', pointsPerModel: 50, flat: true, withUnitKit: true,
        description: OFFICER_DESC + KIT_DESC + ' Rides a Chaos Steed and wears light armour, both included.',
        descEs: OFFICER_DESC_ES + KIT_DESC_ES + ' Monta un Corcel del Caos y lleva Armadura Ligera, ambos incluidos.',
        profiles: [
          { name: 'Chaos Knight officer', nameEs: 'Oficial Caballero del Caos', statLine: OFFICER_STATS },
          { name: 'Chaos Steed', nameEs: 'Corcel del Caos', statLine: CHAOS_STEED_STATS },
        ],
      },
      { id: 'officer-chaos-armour', name: 'Officer: Chaos armour', pointsPerModel: 16, flat: true, requiresOptionId: 'officer' },
    ],
    specialRules: [
      'Light armour & hand weapon (5+ save)',
      'War Horse mount (Caballo de Guerra, M8)',
      'Fast cavalry — lost if they take shields (save becomes 4+)',
      'May carry a magic standard',
    ],
  },
  {
    id: 'ch-hounds',
    name: 'Chaos Hounds',
    nameEs: 'Mastines del Caos',
    role: 'regiment',
    pointsPerModel: 12,
    statLine: statline({ M: 6, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 2, Ld: 6 }),
    minSize: 5,
    noCommand: true,
    // Reino del Caos printed p.103: "un Guerrero del Caos que actúe de
    // 'cuidador' por un coste de +24 puntos ... equipado con Armadura Pesada y
    // Espada ... Puede sustituir su Armadura Pesada por una Armadura del Caos
    // (+7 puntos), y puede equiparse con Arma a Dos Manos (+2 puntos), Alabarda
    // (+2 puntos), o un arma de mano adicional (+1 punto). Puede equiparse con
    // un Escudo (+1 punto)". The hounds carry nothing, so his kit is his own.
    options: [
      {
        id: 'officer', name: 'Officer: Chaos Warrior keeper', pointsPerModel: 24, flat: true,
        description: OFFICER_DESC + ' Heavy armour and hand weapon.',
        descEs: OFFICER_DESC_ES + ' Armadura Pesada y Espada u otra arma de mano.',
        profiles: [{ name: 'Chaos Warrior keeper', nameEs: 'Guerrero del Caos cuidador', statLine: OFFICER_STATS }],
      },
      { id: 'officer-chaos-armour', name: 'Officer: Chaos armour (replaces heavy armour)', pointsPerModel: 7, flat: true, requiresOptionId: 'officer' },
      { id: 'officer-two-hand', name: 'Officer: two-handed weapon', pointsPerModel: 2, flat: true, requiresOptionId: 'officer', exclusiveGroup: 'officer-weapon' },
      { id: 'officer-halberd', name: 'Officer: halberd', pointsPerModel: 2, flat: true, requiresOptionId: 'officer', exclusiveGroup: 'officer-weapon' },
      { id: 'officer-add-hand-weapon', name: 'Officer: additional hand weapon', pointsPerModel: 1, flat: true, requiresOptionId: 'officer', exclusiveGroup: 'officer-weapon' },
      { id: 'officer-shield', name: 'Officer: shield', pointsPerModel: 1, flat: true, requiresOptionId: 'officer' },
    ],
    specialRules: ['Run in packs', 'No standard or musician'],
  },
  {
    id: 'ch-ogres',
    name: 'Chaos Ogres',
    nameEs: 'Ogros del Caos',
    role: 'regiment',
    pointsPerModel: 40,
    statLine: statline({ M: 6, WS: 3, BS: 2, S: 4, T: 5, W: 3, I: 3, A: 2, Ld: 7 }),
    minSize: 2,
    // Reino del Caos printed p.105: "un arma de mano adicional (+1 punto por miniatura), Arma a
    // Dos Manos (+2 puntos), o Alabarda (+2 puntos)"; "Armadura Ligera (+2 puntos) o Armadura
    // Pesada (+3 puntos)".
    options: [...oneExtraWeapon(ADD_HAND_WEAPON_1, TWO_HAND_2, HALBERD_2), SHIELD_1, LIGHT_ARMOUR_2, HEAVY_ARMOUR_3],
    specialRules: ['Causes fear'],
  },

  // ----- Beastman host (Reino del Caos pp.108-110) -----
  {
    id: 'ch-gors',
    championKit: [],
    godStandards: 'any',
    name: 'Gor Beastmen',
    nameEs: 'Gors Hombres Bestia',
    role: 'regiment',
    pointsPerModel: 10,
    statLine: statline({ M: 4, WS: 4, BS: 3, S: 3, T: 4, W: 2, I: 3, A: 1, Ld: 7 }),
    minSize: 5,
    options: [...oneExtraWeapon(HALBERD_2, TWO_HAND_2, ADD_HAND_WEAPON_1), SHIELD_1, LIGHT_ARMOUR_2], // p.108
    specialRules: ['Beast — Animosity', 'May carry a magic standard'],
  },
  {
    id: 'ch-ungors',
    championKit: [],
    name: 'Ungor Beastmen',
    nameEs: 'Ungors Hombres Bestia',
    role: 'regiment',
    pointsPerModel: 4.5,
    statLine: statline({ M: 4, WS: 3, BS: 2, S: 3, T: 4, W: 1, I: 3, A: 1, Ld: 6 }),
    minSize: 5,
    options: [SPEAR_HALF, SHIELD_HALF],
    specialRules: ['Beast — Animosity', 'May skirmish'],
  },
  {
    id: 'ch-bestigors',
    championKit: [],
    godStandards: 'any',
    name: 'Bestigors',
    nameEs: 'Bestigors',
    role: 'regiment',
    pointsPerModel: 18,
    statLine: statline({ M: 4, WS: 5, BS: 3, S: 4, T: 4, W: 2, I: 3, A: 1, Ld: 7 }),
    minSize: 5,
    max: 1,
    options: [SHIELD_1],
    specialRules: [
      '0-1 regiment',
      'Halberd & heavy armour (5+ save)',
      'Immune to Animosity and to panic from Ungors',
      'May carry a magic standard',
    ],
  },
  {
    id: 'ch-minotaurs',
    godStandards: 'any',
    name: 'Minotaurs',
    nameEs: 'Minotauros',
    role: 'regiment',
    pointsPerModel: 42,
    statLine: statline({ M: 6, WS: 4, BS: 3, S: 4, T: 4, W: 3, I: 3, A: 2, Ld: 9 }),
    minSize: 2,
    options: [...oneExtraWeapon(TWO_HAND_2, ADD_HAND_WEAPON_1), LIGHT_ARMOUR_2], // p.110
    specialRules: ['Causes fear', 'Blood Greed (frenzy after breaking a foe)', 'May carry a magic standard'],
  },
  {
    id: 'ch-beast-hounds',
    name: 'Chaos Hounds (Beastman host)',
    nameEs: 'Mastines del Caos (Hombres Bestia)',
    role: 'regiment',
    pointsPerModel: 12,
    statLine: statline({ M: 6, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 2, Ld: 6 }),
    minSize: 5,
    noCommand: true,
    specialRules: ['Run in packs', 'No standard or musician (may be led by a Beastman Champion)'],
  },
  {
    // Paladines del Caos printed p.42 (OLD-71): Khazrak's host "ha de incluir como mínimo
    // una unidad de Mastines del Caos, cuyo valor en puntos será de 10 puntos por
    // miniatura". Owner decision: that one unit, only with Khazrak; other hounds stay 12.
    id: 'ch-khazrak-hounds',
    name: "Chaos Hounds (Khazrak's host)",
    nameEs: 'Mastines del Caos (hueste de Khazrak)',
    role: 'regiment',
    pointsPerModel: 10,
    statLine: statline({ M: 6, WS: 4, BS: 0, S: 4, T: 4, W: 1, I: 4, A: 2, Ld: 6 }),
    minSize: 5,
    max: 1,
    noCommand: true,
    specialRules: [
      'Run in packs',
      'No standard or musician (may be led by a Beastman Champion)',
      "0-1, only with Khazrak the One-Eye: his host's compulsory hound unit at 10 pts per model",
    ],
  },

  // ===================================================================
  // CHARIOTS (counted with War Machines, 0-25%)
  // ===================================================================
  {
    id: 'ch-chariot',
    name: 'Chaos Chariot',
    nameEs: 'Carruaje del Caos',
    role: 'chariot',
    pointsPerModel: 122,
    profiles: [
      // OLD-33 — Reino del Caos printed p.104 = PDF 106: "Carruaje - - - 7 7 3 1 - -"
      { name: 'Chariot', nameEs: 'Carro', statLine: CHAOS_CHARIOT_CHASSIS_STATS },
      { name: '2 Chaos Warriors (crew)', nameEs: '2 Guerreros del Caos (tripulación)', statLine: statline() },
      { name: '2 Chaos Steeds', nameEs: '2 Corceles del Caos', statLine: CHAOS_STEED_STATS },
    ],
    baseCrew: 2,
    options: [SCYTHED_WHEELS, ...CHAOS_CHARIOT_CREW_OPTIONS, perCrewman(CHAOS_ARMOUR_7)],
    specialRules: [
      'Chariot (T7 W3) — drawn by 2 Chaos Steeds, crew of 2 Chaos Warriors',
      'Crew: heavy armour & hand weapon',
      'May take a Mark of Chaos via its general',
      'May carry a magic standard',
    ],
  },
  {
    // OLD-38 — Reino del Caos printed p.104 = PDF 106: same "CARRUAJES DEL CAOS"
    // chassis row as ch-chariot above (see CHAOS_CHARIOT_CHASSIS_STATS); 80 pts,
    // crew of 2 Bárbaros on 2 Caballos de Guerra.
    id: 'ch-marauder-chariot',
    name: 'Marauder Chariot',
    nameEs: 'Carruaje Bárbaro',
    role: 'chariot',
    pointsPerModel: 80,
    profiles: [
      { name: 'Chariot', nameEs: 'Carro', statLine: CHAOS_CHARIOT_CHASSIS_STATS },
      { name: '2 Chaos Marauders (crew)', nameEs: '2 Bárbaros del Caos (tripulación)', statLine: statline({ WS: 4, BS: 3, S: 4, T: 3, I: 4, A: 2, Ld: 7 }) },
      { name: '2 War Horses', nameEs: '2 Caballos de Guerra', statLine: { M: 8, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 1, Ld: 5 } },
    ],
    // p.104: the crew options are shared by both chariots; light armour is for a
    // Marauder crew only, Chaos armour for a Chaos Warrior crew only.
    baseCrew: 2,
    options: [SCYTHED_WHEELS, ...CHAOS_CHARIOT_CREW_OPTIONS, perCrewman(LIGHT_ARMOUR_2)],
    specialRules: [
      'Chariot (T7 W3) — drawn by 2 War Horses, crew of 2 Chaos Marauders',
      'Crew: hand weapon',
      'May carry a magic standard',
    ],
  },
  {
    id: 'ch-beast-chariot',
    name: 'Beastman Chariot',
    nameEs: 'Carruaje de los Hombres Bestia',
    role: 'chariot',
    pointsPerModel: 88,
    profiles: [
      // OLD-33 — Reino del Caos printed p.109 = PDF 111: "Carruaje - - - 7 7 3 1 - -"
      { name: 'Chariot', nameEs: 'Carro', statLine: { S: 7, T: 7, W: 3, I: 1 } },
      { name: '2 Gor Beastmen (crew)', nameEs: '2 Gors Hombres Bestia (tripulación)', statLine: statline({ M: 4, WS: 4, BS: 3, S: 3, T: 4, W: 2, I: 3, A: 1, Ld: 7 }) },
      // OLD-73 - printed p.78 and p.109: "Tuskgor 18 3 0 4 4 2 2 1 3".
      { name: '2 Tuskgors', nameEs: '2 Tuskgors', statLine: { M: 7, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 2, A: 1, Ld: 3 }, specialRules: ['4+ armour save'] },
    ],
    baseCrew: 2,
    // p.109: "un Arma a Dos Manos (+2 puntos por tripulante), o Alabarda (+2 puntos)".
    options: [SCYTHED_WHEELS, ...oneCrewWeapon(TWO_HAND_2, HALBERD_2), ...[LIGHT_ARMOUR_2, SHIELD_1].map(perCrewman)],
    specialRules: [
      'Chariot (T7 W3) — drawn by 2 Tuskgors, crew of 2 Gor Beastmen',
      'Tuskgors: 4+ armour save',
      'Beast',
      'May carry a magic standard',
    ],
  },

  // ===================================================================
  // DAEMONS — Daemonic Legions (Reino del Caos pp.112-117)
  // ===================================================================

  // ----- Greater Daemons -----
  {
    // p.112: M15→6", WS10, BS10, S8, T7, W10, I8, A10, Ld10. 750 pts.
    id: 'ch-bloodthirster',
    godMark: 'mark-khorne',
    name: 'Bloodthirster',
    nameEs: 'Devorador de Almas de Khorne',
    role: 'monster',
    pointsPerModel: 750,
    statLine: statline({ M: 6, WS: 10, BS: 10, S: 8, T: 7, W: 10, I: 8, A: 10, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: withSpawn(DAEMON_HOST.Khorne), onlyIfGeneral: DAEMON_LORDS },
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Greater Daemon of Khorne',
      'Daemonic (4+ daemonic aura save)',
      'Causes terror',
      'Flying',
      'Up to 2 Daemonic Rewards',
    ],
  },
  {
    // p.112: M20→8", WS9, BS10, S7, T7, W7, I10, A6, Ld10. 525 pts.
    id: 'ch-lord-of-change',
    godMark: 'mark-tzeentch',
    name: 'Lord of Change',
    nameEs: 'Señor de la Transformación de Tzeentch',
    role: 'monster',
    pointsPerModel: 525,
    statLine: statline({ M: 8, WS: 9, BS: 10, S: 7, T: 7, W: 7, I: 10, A: 6, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: withSpawn(DAEMON_HOST.Tzeentch), onlyIfGeneral: DAEMON_LORDS },
    lores: ['tzeentch'],
    canBeGeneral: true,
    max: 1,
    options: MASTER_OF_SORCERY,
    specialRules: [
      'Greater Daemon of Tzeentch',
      'Wizard only with Master of Sorcery',
      'Daemonic (4+ daemonic aura save)',
      'Causes terror',
      'Flying',
      'Up to 2 Daemonic Rewards',
    ],
  },
  {
    // p.112: M10→4", WS7, BS7, S7, T8, W10, I4, A7, Ld10. 525 pts.
    id: 'ch-great-unclean-one',
    godMark: 'mark-nurgle',
    name: 'Great Unclean One',
    nameEs: 'Gran Inmundicia de Nurgle',
    role: 'monster',
    pointsPerModel: 525,
    statLine: statline({ M: 4, WS: 7, BS: 7, S: 7, T: 8, W: 10, I: 4, A: 7, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: withSpawn(DAEMON_HOST.Nurgle), onlyIfGeneral: DAEMON_LORDS },
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Greater Daemon of Nurgle',
      'Daemonic (4+ daemonic aura save)',
      'Causes terror',
      'Up to 2 Daemonic Rewards',
    ],
  },
  {
    // p.112: M15→6", WS9, BS10, S7, T7, W8, I7, A6, Ld10. 525 pts.
    id: 'ch-keeper-of-secrets',
    godMark: 'mark-slaanesh',
    name: 'Keeper of Secrets',
    nameEs: 'Guardián de los Secretos de Slaanesh',
    role: 'monster',
    pointsPerModel: 525,
    statLine: statline({ M: 6, WS: 9, BS: 10, S: 7, T: 7, W: 8, I: 7, A: 6, Ld: 10 }),
    isCharacter: true,
    characterRank: 'lord',
    warband: { units: withSpawn(DAEMON_HOST.Slaanesh), onlyIfGeneral: DAEMON_LORDS },
    canBeGeneral: true,
    max: 1,
    specialRules: [
      'Greater Daemon of Slaanesh',
      'Daemonic (4+ daemonic aura save)',
      'Causes terror',
      'Up to 2 Daemonic Rewards',
    ],
  },
  {
    // p.112: M15→6", WS7, BS7, S6, T5, W4, I8, A5, Ld10. 275 pts.
    id: 'ch-daemon-prince',
    name: 'Daemon Prince',
    nameEs: 'Príncipe Demonio',
    role: 'character',
    pointsPerModel: 275,
    statLine: statline({ M: 6, WS: 7, BS: 7, S: 6, T: 5, W: 4, I: 8, A: 5, Ld: 10 }),
    isCharacter: true,
    characterRank: 'hero',
    warband: {
      units: withSpawn(ANY_DAEMONS),
      unitsByMark: {
        'mark-khorne': withSpawn(DAEMON_HOST.Khorne), 'mark-nurgle': withSpawn(DAEMON_HOST.Nurgle),
        'mark-slaanesh': withSpawn(DAEMON_HOST.Slaanesh), 'mark-tzeentch': withSpawn(DAEMON_HOST.Tzeentch),
      },
    },
    canBeGeneral: true,
    options: [MARK_KHORNE, MARK_NURGLE, MARK_SLAANESH, MARK_TZEENTCH],
    specialRules: [
      'Daemonic (4+ daemonic aura save)',
      'Causes terror',
      'Flying',
      'Up to 2 Daemonic Rewards',
      'May take a Mark of Chaos (Khorne +45, Nurgle +40, Tzeentch +10, Slaanesh +35)',
    ],
  },

  // ----- Daemonic Legion BSB (0-1 per Daemon lord host) -----
  // OLD-77 — printed p.113 = PDF 115 gives one row per god, each at its own price,
  // and a mount for three of them. One entry per god; a unitGroupCaps entry keeps
  // the army to one of the four. The Khorne entry keeps the old `ch-daemon-bsb` id
  // so rosters saved before the split still load.
  ...([
    {
      id: 'ch-daemon-bsb', god: 'Khorne', points: 110,
      name: 'Daemonic Battle Standard Bearer (Bloodletter)', nameEs: 'Portaestandarte de Batalla Demoníaco (Desangrador)',
      stats: { WS: 6, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 3, Ld: 10 }, save: true,
      mounts: [JUGGERNAUT],
    },
    {
      id: 'ch-daemon-bsb-nurgle', god: 'Nurgle', points: 120,
      name: 'Daemonic Battle Standard Bearer (Plaguebearer)', nameEs: 'Portaestandarte de Batalla Demoníaco (Portador de Plaga)',
      stats: { WS: 6, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 3, Ld: 10 }, save: true,
      mounts: [BEAST_OF_NURGLE],
    },
    {
      id: 'ch-daemon-bsb-tzeentch', god: 'Tzeentch', points: 125,
      name: 'Daemonic Battle Standard Bearer (Pink Horror)', nameEs: 'Portaestandarte de Batalla Demoníaco (Horror Rosa)',
      stats: { WS: 6, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 3, Ld: 10 }, save: false,
      mounts: [],
    },
    {
      id: 'ch-daemon-bsb-slaanesh', god: 'Slaanesh', points: 125,
      name: 'Daemonic Battle Standard Bearer (Daemonette)', nameEs: 'Portaestandarte de Batalla Demoníaco (Diablilla)',
      stats: { WS: 7, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 4, Ld: 10 }, save: true,
      // p.113 prints the Steed at +15 here, and +25 for the Daemonette regiment (p.117).
      // Each entry keeps the price its own row prints.
      mounts: [STEED_OF_SLAANESH],
    },
  ] as const).map((b): UnitProfile => ({
    id: b.id,
    name: b.name,
    nameEs: b.nameEs,
    role: 'character',
    pointsPerModel: b.points,
    statLine: statline({ M: 4, ...b.stats }),
    isCharacter: true,
    characterRank: 'hero',
    canBeBSB: true,
    isBSB: true,
    leads: DAEMON_REGIMENTS[b.god],
    // p.113: its only permitted item is its god's War Standard (p.60 limits
    // those standards to it). They are not in the item data yet, so nothing is
    // allowed. Their cards came in the Reino del Caos box and are in no source
    // here; OLD-85 tracks them. When they are added, this becomes
    // `magicItemSlots: 1` with `allowedMagicItems: [<its god's standard>]`.
    magicItemSlots: 0,
    allowedMagicItems: [],
    max: 1,
    ...(b.mounts.length ? { mounts: daemonSteeds(b.mounts, DAEMON_REGIMENTS[b.god]) } : {}),
    specialRules: [
      '0-1 per Daemon lord host',
      `Daemon of ${b.god}`,
      b.save ? 'Daemonic (4+ aura save)' : 'No daemonic aura save',
      'Must be in a unit of same daemon type',
      ...(b.mounts.length ? ['Must ride its god\'s steed if its unit does'] : []),
      'May carry the war standard of its god',
      'Cannot hold magic items (Daemonic champions cannot hold magic items)',
    ],
  })),

  // ----- Daemonic Paladins (Reino del Caos pp.114-117, "Oficial") -----
  // Each daemon regiment "puede estar al mando de un Paladín", a champion and so a
  // character (Reglamento: "Un regimiento puede incluir un único personaje Paladín").
  // "Los Paladines Demoníacos no pueden poseer objetos mágicos." The mounted unit's
  // Paladin costs the foot price plus the unit's mount: Compañía Infernal 130 = 60 +
  // Juggernaut 70, Jinete de Plaga 145 = 70 + Bestia 75, mounted Diablilla 100 = 75 +
  // Corcel 25. So one entry per god with that mount as an option. Each unit takes one
  // officer: this Paladin or its god's Daemonic Battle Standard Bearer (same `leads`),
  // who "sustituye al oficial habitual de la unidad" (p.113).
  ...([
    {
      id: 'ch-bloodletter-champion', god: 'Khorne', points: 60,
      name: 'Bloodletter Champion', nameEs: 'Desangrador Paladín',
      stats: { WS: 6, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 3, Ld: 10 }, save: true,
      leadsEn: 'Leads a unit of Bloodletters or the Bloodletters on Juggernauts',
      mounts: [JUGGERNAUT],
    },
    {
      id: 'ch-plaguebearer-champion', god: 'Nurgle', points: 70,
      name: 'Plaguebearer Champion', nameEs: 'Portador de Plaga Paladín',
      stats: { WS: 6, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 3, Ld: 10 }, save: true,
      leadsEn: 'Leads a unit of Plaguebearers or the Plague Riders',
      mounts: [BEAST_OF_NURGLE],
    },
    {
      id: 'ch-pink-horror-champion', god: 'Tzeentch', points: 75,
      name: 'Pink Horror Champion', nameEs: 'Horror Rosa Paladín',
      stats: { WS: 6, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 3, Ld: 10 }, save: false,
      leadsEn: 'Leads a unit of Pink Horrors',
      mounts: [],
    },
    {
      id: 'ch-daemonette-champion', god: 'Slaanesh', points: 75,
      name: 'Daemonette Champion', nameEs: 'Diablilla Paladín',
      stats: { WS: 7, BS: 6, S: 5, T: 3, W: 1, I: 7, A: 4, Ld: 10 }, save: true,
      leadsEn: 'Leads a unit of Daemonettes or the Mounted Daemonettes',
      // p.117: 100 mounted, so the Steed at the regiment's +25 (the BSB's row prints +15).
      mounts: [{ ...STEED_OF_SLAANESH, points: 25 }],
    },
  ] as const).map((c): UnitProfile => ({
    id: c.id,
    name: c.name,
    nameEs: c.nameEs,
    role: 'character',
    pointsPerModel: c.points,
    statLine: statline({ M: 4, ...c.stats }),
    isCharacter: true,
    characterRank: 'champion',
    leads: DAEMON_REGIMENTS[c.god],
    magicItemSlots: 0,
    allowedMagicItems: [],
    ...(c.mounts.length ? { mounts: daemonSteeds(c.mounts, DAEMON_REGIMENTS[c.god]) } : {}),
    specialRules: [
      `Daemon of ${c.god}`,
      c.save ? 'Daemonic (4+ aura save)' : 'No daemonic aura save',
      'Causes fear',
      c.leadsEn,
      ...(c.mounts.length ? ['Must ride its god\'s steed if its unit does'] : []),
      'Cannot hold magic items (Daemonic champions cannot hold magic items)',
    ],
  })),

  // ----- Daemon units -----
  {
    // p.114: M10→4", WS5, BS5, S4, T3, W1, I6, A2, Ld10. 20 pts/model.
    id: 'ch-bloodletters',
    godStandards: { mark: 'mark-khorne' },
    name: 'Bloodletters of Khorne',
    nameEs: 'Desangradores de Khorne',
    role: 'regiment',
    pointsPerModel: 20,
    statLine: statline({ M: 4, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 2, Ld: 10 }),
    minSize: 5,
    specialRules: ['Daemon of Khorne', 'Daemonic (4+ aura save)', 'Causes fear', 'Hellblade (D3 wounds)', 'May carry a magic standard'],
  },
  {
    // p.114: Juggernaut M18→7". Bloodletter on Juggernaut 90 pts/model (20+70).
    // Cavalry M = mount M = 7.
    id: 'ch-bloodletters-juggernaut',
    godStandards: { mark: 'mark-khorne' },
    name: 'Bloodletters on Juggernauts',
    nameEs: 'Compañía Infernal de Khorne',
    role: 'regiment',
    pointsPerModel: 90,
    statLine: statline({ M: 4, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 2, Ld: 10 }),
    mount: { name: 'Juggernaut of Khorne', nameEs: 'Devastador de Khorne', statLine: JUGGERNAUT_STATS, specialRules: ['Impact hits'] },
    minSize: 1,
    // p.114: "Una unidad del ejército puede estar montada sobre Juggernauts" (0-1),
    // and its standard bearer and musician cost "110 puntos cada uno", not double
    // the 90-point model.
    max: 1,
    commandGroup: { points: 110 },
    specialRules: [
      'Daemon of Khorne',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Hellblade (D3 wounds)',
      'Mounted on Juggernauts (M7, S5, T5, Impact hits)',
      'No minimum unit size',
      '0-1 unit',
      'May carry a magic standard',
    ],
  },
  {
    // p.114: M25→10", WS5, BS0, S5, T4, W2, I6, A1, Ld10. 35 pts/model.
    // S corrected to 5 from PDF (current file had S4).
    id: 'ch-khorne-hounds',
    name: 'Flesh Hounds of Khorne',
    nameEs: 'Mastines de Khorne',
    role: 'regiment',
    pointsPerModel: 35,
    statLine: statline({ M: 10, WS: 5, BS: 0, S: 5, T: 4, W: 2, I: 6, A: 1, Ld: 10 }),
    minSize: 5,
    noCommand: true,
    specialRules: ['Daemon of Khorne', 'Daemonic (4+ aura save)', 'Causes fear', 'Collar of Khorne (immune to magic)'],
  },
  {
    // p.115: M10→4", WS5, BS5, S4, T3, W1, I6, A2, Ld10. 30 pts/model.
    id: 'ch-plaguebearers',
    godStandards: { mark: 'mark-nurgle' },
    // p.115: "Una unidad de Portadores de Plaga o Jinetes de Plaga tiene un nivel de magia
    // y puede lanzar hechizos como un Hechicero", from the Nurgle deck.
    lores: ['nurgle'],
    name: 'Plaguebearers of Nurgle',
    nameEs: 'Portadores de Plaga de Nurgle',
    role: 'regiment',
    pointsPerModel: 30,
    statLine: statline({ M: 4, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 2, Ld: 10 }),
    minSize: 5,
    specialRules: [
      'Daemon of Nurgle',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Plague Sword (slays mortals on 4+)',
      'Cloud of Flies (-1 to hit them)',
      'Unit casts as a wizard (level by unit size: 1-5=L1, 6-10=L2, 11-15=L3, 16+=L4)',
      'May carry a magic standard',
    ],
  },
  {
    // OLD-77 — p.115: "Una unidad del ejército puede estar montada sobre Bestias de
    // Nurgle (+75 puntos por miniatura)", the Plague Riders: 30 + 75 = 105 per model,
    // no minimum size, standard bearer and musician "135 puntos" each.
    id: 'ch-plague-riders',
    godStandards: { mark: 'mark-nurgle' },
    lores: ['nurgle'], // p.115, as the Plaguebearers
    name: 'Plague Riders of Nurgle',
    nameEs: 'Jinetes de Plaga de Nurgle',
    role: 'regiment',
    pointsPerModel: 105,
    statLine: statline({ M: 4, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 2, Ld: 10 }),
    mount: { name: 'Beast of Nurgle', nameEs: 'Bestia de Nurgle', statLine: BEAST_OF_NURGLE_STATS, statNotes: BEAST_OF_NURGLE_NOTES },
    minSize: 1,
    max: 1,
    commandGroup: { points: 135 },
    specialRules: [
      'Daemon of Nurgle',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Plague Sword (slays mortals on 4+)',
      'Mounted on Beasts of Nurgle',
      'Unit casts as a wizard (level by unit size: 1-5=L1, 6-10=L2, 11-15=L3, 16+=L4)',
      'No minimum unit size',
      '0-1 unit',
      'May carry a magic standard',
    ],
  },
  {
    // p.114: M10→4", WS3, BS3, S3, T3, W3, I4, A3, Ld7. 30 pts/base.
    id: 'ch-nurglings',
    name: 'Nurglings',
    nameEs: 'Nurgletes',
    role: 'regiment',
    pointsPerModel: 30,
    statLine: statline({ M: 4, WS: 3, BS: 3, S: 3, T: 3, W: 3, I: 4, A: 3, Ld: 7 }),
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Daemon of Nurgle',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Each base = one multi-wound model; cannot be flanked',
    ],
  },
  {
    // OLD-43 — printed p.85 = PDF 87: "Bestia de Nurgle 8 3 0 3 5 3 3 1D6 6".
    // 75 pts/model. Shares the mount's row (BEAST_OF_NURGLE_STATS, above) so the
    // two cannot drift; the `statline()` helper is deliberately NOT used here
    // because it would default the Attacks column back to a number.
    id: 'ch-beasts-of-nurgle',
    name: 'Beasts of Nurgle',
    nameEs: 'Bestias de Nurgle',
    role: 'monster',
    pointsPerModel: 75,
    statLine: BEAST_OF_NURGLE_STATS,
    statNotes: BEAST_OF_NURGLE_NOTES,
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Daemon of Nurgle',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Random extra movement (additional random move toward enemy)',
      'D6 attacks ignoring armour',
      'Slime trail (S3 hit on attackers from flank/rear)',
    ],
  },
  {
    // p.116: M10→4", WS5, BS5, S4, T3, W1, I6, A2, Ld10. 35 pts/model.
    id: 'ch-pink-horrors',
    godStandards: { mark: 'mark-tzeentch' },
    lores: ['tzeentch'],
    name: 'Pink Horrors of Tzeentch',
    nameEs: 'Horrores Rosa de Tzeentch',
    role: 'regiment',
    pointsPerModel: 35,
    statLine: statline({ M: 4, WS: 5, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 2, Ld: 10 }),
    minSize: 5,
    specialRules: [
      'Daemon of Tzeentch',
      'Causes fear',
      'No daemonic aura save',
      'Unit casts as a wizard (level by unit size: 1-5=L1, 6-10=L2, 11-15=L3, 16+=L4)',
      'Division — splits into 2 Blue Horrors when wounded',
      'May carry a magic standard',
    ],
  },
  {
    // p.116: M22→9", WS3, BS5, S5, T4, W2, I4, A2, Ld10. 50 pts/model.
    id: 'ch-flamers',
    name: 'Flamers of Tzeentch',
    nameEs: 'Incineradores de Tzeentch',
    role: 'monster',
    pointsPerModel: 50,
    statLine: statline({ M: 9, WS: 3, BS: 5, S: 5, T: 4, W: 2, I: 4, A: 2, Ld: 10 }),
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Daemon of Tzeentch',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Flame attack — 15cm range, D6 hits at S3',
      'Flamer attack in combat (D3 wounds)',
      'Bounding move (ignores obstacles)',
    ],
  },
  {
    // p.117: Diablilla M10→4", WS6, BS5, S4, T3, W1, I6, A3, Ld10. 35 pts/model.
    // Steed of Slaanesh (Corcel de Slaanesh) M30→12", +25 pts/model.
    id: 'ch-daemonettes',
    godStandards: { mark: 'mark-slaanesh' },
    lores: ['slaanesh'],
    name: 'Daemonettes of Slaanesh',
    nameEs: 'Diablillas de Slaanesh',
    role: 'regiment',
    pointsPerModel: 35,
    statLine: statline({ M: 4, WS: 6, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 3, Ld: 10 }),
    minSize: 5,
    // p.117: "70 puntos cada una". The mounted ones (95) are `ch-mounted-daemonettes`.
    commandGroup: { points: 70 },
    specialRules: [
      'Daemon of Slaanesh',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Unit casts as a wizard (level by unit size: 1-5=L1, 6-10=L2, 11-15=L3, 16+=L4)',
      'May carry a magic standard',
    ],
  },
  {
    // OLD-77 — p.117: one unit may ride Steeds of Slaanesh (+25 per model, so 60),
    // with no minimum size. Its own entry because the mounted standard bearer and
    // musician cost "95 puntos", a price that does not follow from the model's.
    id: 'ch-mounted-daemonettes',
    godStandards: { mark: 'mark-slaanesh' },
    lores: ['slaanesh'],
    name: 'Mounted Daemonettes of Slaanesh',
    nameEs: 'Diablillas montadas de Slaanesh',
    role: 'regiment',
    pointsPerModel: 60,
    statLine: statline({ M: 4, WS: 6, BS: 5, S: 4, T: 3, W: 1, I: 6, A: 3, Ld: 10 }),
    mount: { name: 'Steed of Slaanesh', nameEs: 'Corcel de Slaanesh', statLine: STEED_OF_SLAANESH_STATS },
    minSize: 1,
    max: 1,
    commandGroup: { points: 95 },
    specialRules: [
      'Daemon of Slaanesh',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Unit casts as a wizard (level by unit size: 1-5=L1, 6-10=L2, 11-15=L3, 16+=L4)',
      'Mounted on Steeds of Slaanesh',
      'No minimum unit size',
      '0-1 unit',
      'May carry a magic standard',
    ],
  },
  {
    // p.117: Diablo M15→6", WS3, BS0, S3, T3, W1, I3, A3, Ld8. 30 pts/model.
    id: 'ch-fiends-of-slaanesh',
    name: 'Fiends of Slaanesh',
    nameEs: 'Diablos de Slaanesh',
    role: 'monster',
    pointsPerModel: 30,
    statLine: statline({ M: 6, WS: 3, BS: 0, S: 3, T: 3, W: 1, I: 3, A: 3, Ld: 8 }),
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Daemon of Slaanesh',
      'Daemonic (4+ aura save)',
      'Causes fear',
      'Scorpion tail (auto-wound on a hit that beats armour)',
      'Soporific musk (-1 to hit them)',
    ],
  },

  // ===================================================================
  // MONSTERS & REGIMENTS — Grey Infernal (Reino del Caos pp.118-120)
  // ===================================================================
  {
    // OLD-43 — printed p.90 = PDF 92 (the "p.120" cited before was not a page of
    // this book): "Engendro del Caos 5D6 3 0 4 5 3 3 1D6 10". 70 pts/model.
    // BOTH tokens are confirmed by the rules text: "un atributo de movimiento de
    // 5D6 centímetros" and "pueden efectuar 1D6 ataques". M and A are therefore
    // absent from the statline and printed from `statNotes` instead — they were
    // previously stored as invented numbers (M 4, A 1).
    //
    // The "cm" suffix on the Movement token is deliberate. Every other Movement
    // in this repo is converted to inches (the books print centimetres), but a
    // dice expression cannot be converted — 5D6cm is not 2D6" — so the unit is
    // stated explicitly rather than silently implying inches.
    id: 'ch-chaos-spawn',
    name: 'Chaos Spawn',
    nameEs: 'Engendro del Caos',
    role: 'monster',
    pointsPerModel: 70,
    statLine: { WS: 3, BS: 0, S: 4, T: 5, W: 3, I: 3, Ld: 10 },
    statNotes: { M: '5D6cm', A: '1D6' },
    minSize: 1,
    noCommand: true,
    specialRules: [
      'Random movement 5D6cm toward the enemy (M varies)',
      '1D6 attacks (A varies)',
      'Causes fear',
      'Immune to psychology',
    ],
  },
  {
    // p.118: M10→4", WS4, BS0, S4, T4, W2, I2, A1, Ld6. 15 pts/model.
    id: 'ch-harpies',
    name: 'Harpies',
    nameEs: 'Arpías',
    // OLD-83: printed in the Grey Infernal section (p.118) among "los monstruos que forman
    // regimientos", so a monster for composition that still forms a unit of 5 or more.
    role: 'monster',
    formsUnits: true,
    pointsPerModel: 15,
    statLine: statline({ M: 4, WS: 4, BS: 0, S: 4, T: 4, W: 2, I: 2, A: 1, Ld: 6 }),
    minSize: 5,
    noCommand: true,
    // p.118: "Si el General es un Señor de la Guerra Hombre Bestia, el ejército puede incluir
    // cualquier número de unidades de Arpías. En los demás casos ... tan sólo ... una unidad".
    // The Beastman Warlords are the characters of p.106-107's "Señores de la Guerra Hombres
    // Bestia" section (Caudillo, Shaman) and the two special characters printed as one.
    max: 1,
    maxLiftedByGeneral: ['ch-beastlord', 'ch-beast-chieftain', 'ch-beast-shaman', 'ch-khazrak', 'ch-gorthor'],
    specialRules: [
      'Flying',
      'No champions, standards or musicians',
      'Cannot be led by characters',
      '0-1 unit, any number if the General is a Beastman Warlord',
    ],
  },
  {
    // p.118: M15→6", WS3, BS1, S5, T4, W3, I1, A4, Ld7. 65 pts/model.
    id: 'ch-chaos-trolls',
    name: 'Chaos Trolls',
    nameEs: 'Trolls del Caos',
    role: 'monster',
    pointsPerModel: 65,
    statLine: statline({ M: 6, WS: 3, BS: 1, S: 5, T: 4, W: 3, I: 1, A: 4, Ld: 7 }),
    // p.118: a unit of any size (no minimum of 5), and "Cualquier unidad puede incluir un
    // portaestandarte y/o un músico por el doble del valor en puntos de un Troll del Caos",
    // armed like the unit. Still a Grey Infernal monster for composition.
    formsUnits: true,
    minSize: 1,
    options: [TWO_HAND_2],
    specialRules: ['Causes fear', 'Stupidity', 'Regeneration', 'Vomit attack (S5, no armour save)'],
  },
  {
    // p.119: M15→6", WS4, BS2, S5, T5, W4, I2, A3, Ld7. 87 pts/model.
    // Options: +2pts two-handed weapon, +1pt extra hand weapon, +2pts light armour.
    id: 'ch-dragon-ogres',
    name: 'Dragon Ogres',
    nameEs: 'Ogros Dragón',
    role: 'monster',
    pointsPerModel: 87,
    statLine: statline({ M: 6, WS: 4, BS: 2, S: 5, T: 5, W: 4, I: 2, A: 3, Ld: 7 }),
    // p.119: a unit of any size, a standard bearer and musician "por el doble del valor en
    // puntos de un Ogro Dragón normal", and "Cualquier unidad puede portar un estandarte
    // mágico". Still a Grey Infernal monster for composition.
    formsUnits: true,
    minSize: 1,
    // p.119: "Armas a Dos Manos (+2 punto por miniatura), o un arma de mano adicional
    // (+1 punto por miniatura)", one or the other (OLD-83); light armour goes with either.
    options: [...oneExtraWeapon(TWO_HAND_2, ADD_HAND_WEAPON_1), LIGHT_ARMOUR_2],
    specialRules: [
      'Causes fear',
      'Scaly skin (5+ save)',
      'Immune to lightning — frenzy if struck by it',
      'May carry a magic standard',
    ],
  },
  {
    // p.119: Ratas M15→6", Sapos M10→4", Lagartos M10→4", Murciélagos M10→4",
    // Serpientes M8→3", Insectos M10→4", Escorpiones M10→4". 100 pts/swarm base.
    // Use the Rats profile as representative; M6 is the fastest (Rats).
    id: 'ch-swarms',
    name: 'Swarms',
    nameEs: 'Enjambres',
    // OLD-83: printed in the Grey Infernal section (p.119) and named on p.118 among "los
    // monstruos que forman regimientos": a monster for composition, a unit of 1+ bases.
    role: 'monster',
    formsUnits: true,
    pointsPerModel: 100,
    statLine: statline({ M: 6, WS: 3, BS: 0, S: 3, T: 2, W: 5, I: 1, A: 5, Ld: 10 }),
    minSize: 1,
    noCommand: true,
    specialRules: [
      '100 pts per swarm base (each base = 1 unit of mixed creatures)',
      'All bases in a unit must be same creature type',
      'Immune to psychology',
      'Cannot be flanked',
    ],
  },
  {
    // p.120: Dragón del Caos M15→6", WS6, BS0, S7, T7, W7, I6, A8, Ld8. 625 pts.
    id: 'ch-chaos-dragon',
    name: 'Chaos Dragon',
    nameEs: 'Dragón del Caos',
    role: 'monster',
    pointsPerModel: 625,
    statLine: statline({ M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 7, I: 6, A: 8, Ld: 8 }),
    specialRules: [
      'Large target',
      'Causes terror',
      'Flying',
      'Scaly skin (4+ save)',
      'Two breath attacks — Dark Fire (S4 template) & Contagious Vapours (S4, no save)',
    ],
  },
  {
    // p.120: Quimera M15→6", WS4, BS0, S7, T6, W6, I4, A6, Ld8. 250 pts.
    id: 'ch-chimera',
    name: 'Chimera',
    nameEs: 'Quimera',
    role: 'monster',
    pointsPerModel: 250,
    statLine: statline({ M: 6, WS: 4, BS: 0, S: 7, T: 6, W: 6, I: 4, A: 6, Ld: 8 }),
    specialRules: ['Large target', 'Causes terror'],
  },
  {
    // p.120: Basilisco M10→4", WS3, BS0, S4, T4, W2, I4, A3, Ld6. 150 pts.
    id: 'ch-basilisk',
    name: 'Basilisk',
    nameEs: 'Basilisco',
    role: 'monster',
    pointsPerModel: 150,
    statLine: statline({ M: 4, WS: 3, BS: 0, S: 4, T: 4, W: 2, I: 4, A: 3, Ld: 6 }),
    specialRules: ['Causes fear', 'Petrifying gaze'],
  },
  {
    // p.120: Dragón M15→6", WS6, BS0, S6, T6, W7, I8, A7, Ld7. 450 pts.
    id: 'ch-dragon',
    name: 'Dragon',
    nameEs: 'Dragón',
    role: 'monster',
    pointsPerModel: 450,
    statLine: statline({ M: 6, WS: 6, BS: 0, S: 6, T: 6, W: 7, I: 8, A: 7, Ld: 7 }),
    specialRules: ['Large target', 'Causes terror', 'Flying', 'Breath weapon'],
  },
  {
    // p.120: Gran Dragón M15→6", WS7, BS0, S7, T7, W8, I7, A8, Ld8. 600 pts (T fixed, OLD-77).
    id: 'ch-great-dragon',
    name: 'Great Dragon',
    nameEs: 'Gran Dragón',
    role: 'monster',
    pointsPerModel: 600,
    statLine: statline({ M: 6, WS: 7, BS: 0, S: 7, T: 7, W: 8, I: 7, A: 8, Ld: 8 }),
    specialRules: ['Large target', 'Causes terror', 'Flying', 'Breath weapon'],
  },
  {
    // p.120: Dragón Emperador M15→6", WS8, BS0, S8, T8, W9, I6, A9, Ld9. 750 pts.
    id: 'ch-emperor-dragon',
    name: 'Emperor Dragon',
    nameEs: 'Dragón Emperador',
    role: 'monster',
    pointsPerModel: 750,
    statLine: statline({ M: 6, WS: 8, BS: 0, S: 8, T: 8, W: 9, I: 6, A: 9, Ld: 9 }),
    specialRules: ['Large target', 'Causes terror', 'Flying', 'Breath weapon'],
  },
  {
    // p.120: Grifo M15→6", WS5, BS0, S6, T5, W5, I7, A4, Ld8. 150 pts.
    id: 'ch-griffon',
    name: 'Griffon',
    nameEs: 'Grifo',
    role: 'monster',
    pointsPerModel: 150,
    statLine: statline({ M: 6, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 7, A: 4, Ld: 8 }),
    specialRules: ['Large target', 'Causes fear', 'Flying'],
  },
  {
    // p.120: Hipogrifo M20→8", WS5, BS0, S6, T5, W5, I6, A3, Ld8. 145 pts (S/W/I fixed, OLD-77).
    id: 'ch-hippogriff',
    name: 'Hippogriff',
    nameEs: 'Hipogrifo',
    role: 'monster',
    pointsPerModel: 145,
    statLine: statline({ M: 8, WS: 5, BS: 0, S: 6, T: 5, W: 5, I: 6, A: 3, Ld: 8 }),
    specialRules: ['Large target', 'Causes fear', 'Flying'],
  },
  {
    // p.120: Hidra M15→6", WS3, BS0, S5, T6, W7, I3, A5, Ld6. 225 pts.
    id: 'ch-hydra',
    name: 'Hydra',
    nameEs: 'Hidra',
    role: 'monster',
    pointsPerModel: 225,
    statLine: statline({ M: 6, WS: 3, BS: 0, S: 5, T: 6, W: 7, I: 3, A: 5, Ld: 6 }),
    specialRules: ['Causes terror', 'Regeneration', 'Multiple heads'],
  },
  {
    // p.120: Mantícora M15→6", WS6, BS0, S7, T7, W5, I4, A4, Ld8. 200 pts (I fixed, OLD-77).
    id: 'ch-manticore',
    name: 'Manticore',
    nameEs: 'Mantícora',
    role: 'monster',
    pointsPerModel: 200,
    statLine: statline({ M: 6, WS: 6, BS: 0, S: 7, T: 7, W: 5, I: 4, A: 4, Ld: 8 }),
    specialRules: ['Large target', 'Causes terror', 'Flying'],
  },
  {
    // p.120: Serpiente Alada M15→6", WS5, BS0, S5, T6, W4, I4, A3, Ld5. 180 pts (WS/S/T/W fixed, OLD-77).
    id: 'ch-winged-serpent',
    name: 'Winged Serpent',
    nameEs: 'Serpiente Alada',
    role: 'monster',
    pointsPerModel: 180,
    statLine: statline({ M: 6, WS: 5, BS: 0, S: 5, T: 6, W: 4, I: 4, A: 3, Ld: 5 }),
    specialRules: ['Flying', 'Causes fear'],
  },
]

// FAQ v2.20 §31.4/§31.7: a unit of daemons of a given Chaos god requires a champion-rank-or-higher
// character of that SAME god — either a fixed-god character (greater daemon / special character)
// or a generic Chaos character bearing that god's Mark (a selectable option). The generic
// ch-daemon-bsb (one merged entry for all four gods) is intentionally NOT a satisfier.
// The fixed-god characters are the ones whose profile carries that `godMark`.
const charactersOf = (mark: string): string[] => units.filter((u) => u.godMark === mark).map((u) => u.id)
const KHORNE_CHARS = charactersOf('mark-khorne')
const TZEENTCH_CHARS = charactersOf('mark-tzeentch')
const NURGLE_CHARS = charactersOf('mark-nurgle')
const SLAANESH_CHARS = charactersOf('mark-slaanesh')

const KHORNE = { mark: 'mark-khorne', gods: KHORNE_CHARS, reqEn: 'a Khorne character (champion rank or higher)', reqEs: 'un personaje de Khorne (rango paladín o superior)' }
const TZEENTCH = { mark: 'mark-tzeentch', gods: TZEENTCH_CHARS, reqEn: 'a Tzeentch character (champion rank or higher)', reqEs: 'un personaje de Tzeentch (rango paladín o superior)' }
const NURGLE = { mark: 'mark-nurgle', gods: NURGLE_CHARS, reqEn: 'a Nurgle character (champion rank or higher)', reqEs: 'un personaje de Nurgle (rango paladín o superior)' }
const SLAANESH = { mark: 'mark-slaanesh', gods: SLAANESH_CHARS, reqEn: 'a Slaanesh character (champion rank or higher)', reqEs: 'un personaje de Slaanesh (rango paladín o superior)' }

const DAEMON_DEPS = [
  { unitId: 'ch-bloodthirster', g: KHORNE, labelEn: 'Bloodthirster', labelEs: 'Devorador de Almas de Khorne' },
  { unitId: 'ch-bloodletters', g: KHORNE, labelEn: 'Bloodletters of Khorne', labelEs: 'Desangradores de Khorne' },
  { unitId: 'ch-bloodletters-juggernaut', g: KHORNE, labelEn: 'Bloodletters on Juggernauts', labelEs: 'Compañía Infernal de Khorne' },
  { unitId: 'ch-khorne-hounds', g: KHORNE, labelEn: 'Flesh Hounds of Khorne', labelEs: 'Mastines de Khorne' },
  { unitId: 'ch-lord-of-change', g: TZEENTCH, labelEn: 'Lord of Change', labelEs: 'Señor de la Transformación de Tzeentch' },
  { unitId: 'ch-pink-horrors', g: TZEENTCH, labelEn: 'Pink Horrors of Tzeentch', labelEs: 'Horrores Rosa de Tzeentch' },
  { unitId: 'ch-flamers', g: TZEENTCH, labelEn: 'Flamers of Tzeentch', labelEs: 'Incineradores de Tzeentch' },
  { unitId: 'ch-great-unclean-one', g: NURGLE, labelEn: 'Great Unclean One', labelEs: 'Gran Inmundicia de Nurgle' },
  { unitId: 'ch-plaguebearers', g: NURGLE, labelEn: 'Plaguebearers of Nurgle', labelEs: 'Portadores de Plaga de Nurgle' },
  { unitId: 'ch-plague-riders', g: NURGLE, labelEn: 'Plague Riders of Nurgle', labelEs: 'Jinetes de Plaga de Nurgle' },
  { unitId: 'ch-nurglings', g: NURGLE, labelEn: 'Nurglings', labelEs: 'Nurgletes' },
  { unitId: 'ch-beasts-of-nurgle', g: NURGLE, labelEn: 'Beasts of Nurgle', labelEs: 'Bestias de Nurgle' },
  { unitId: 'ch-keeper-of-secrets', g: SLAANESH, labelEn: 'Keeper of Secrets', labelEs: 'Guardián de los Secretos de Slaanesh' },
  { unitId: 'ch-daemonettes', g: SLAANESH, labelEn: 'Daemonettes of Slaanesh', labelEs: 'Diablillas de Slaanesh' },
  { unitId: 'ch-mounted-daemonettes', g: SLAANESH, labelEn: 'Mounted Daemonettes of Slaanesh', labelEs: 'Diablillas montadas de Slaanesh' },
  { unitId: 'ch-fiends-of-slaanesh', g: SLAANESH, labelEn: 'Fiends of Slaanesh', labelEs: 'Diablos de Slaanesh' },
]

export const CHAOS: Army = {
  id: 'chaos',
  name: 'Chaos',
  nameEs: 'Reino del Caos',
  composition: STANDARD_5E_COMPOSITION,
  units,
  magicItems: COMMON_MAGIC_ITEMS,
  selectionRules: {
    // Paladines del Caos p.17: ONE regiment of his host may be the Swords of Chaos.
    unitGroupCaps: [
      { ids: ['ch-swords-of-chaos-warriors', 'ch-swords-of-chaos-knights'], max: 1, labelEn: 'Swords of Chaos', labelEs: 'Espadas del Caos' },
      // Reino del Caos p.113: "0-1 Portaestandarte de Batalla Demoníaco", whichever god.
      {
        ids: ['ch-daemon-bsb', 'ch-daemon-bsb-nurgle', 'ch-daemon-bsb-tzeentch', 'ch-daemon-bsb-slaanesh'],
        max: 1, labelEn: 'Daemonic Battle Standard Bearer', labelEs: 'Portaestandarte de Batalla Demoníaco',
      },
    ],
    dependencies: [
      ...DAEMON_DEPS.map((d) => ({
        unitId: d.unitId,
        requiresAnyOf: d.g.gods,
        requiresOption: d.g.mark,
        labelEn: d.labelEn,
        labelEs: d.labelEs,
        requiresLabelEn: d.g.reqEn,
        requiresLabelEs: d.g.reqEs,
      })),
      // OLD-71, Paladines del Caos p.17 and p.42.
      { unitId: 'ch-swords-of-chaos-warriors', requiresAnyOf: ['ch-archaon'], labelEn: 'Swords of Chaos (Chaos Warriors)', labelEs: 'Espadas del Caos (Guerreros del Caos)' },
      { unitId: 'ch-swords-of-chaos-knights', requiresAnyOf: ['ch-archaon'], labelEn: 'Swords of Chaos (Chaos Knights)', labelEs: 'Espadas del Caos (Caballeros del Caos)' },
      { unitId: 'ch-khazrak-hounds', requiresAnyOf: ['ch-khazrak'], labelEn: "Chaos Hounds (Khazrak's host)", labelEs: 'Mastines del Caos (hueste de Khazrak)' },
      { unitId: 'ch-khazrak', requiresAnyOf: ['ch-khazrak-hounds'], labelEn: 'Khazrak the One-Eye', labelEs: 'Khazrak el Tuerto' },
      // OLD-89, Reino del Caos p.102: "sólo si el General es un Paladín o un Hechicero del Caos". The named
      // characters are the mortal ones who may be General.
      {
        unitId: 'ch-battle-standard',
        requiresAnyOf: ['ch-lord', 'ch-hero', 'ch-champion', 'ch-sorcerer', 'ch-archaon', 'ch-valnir', 'ch-dechala', 'ch-egrimm'],
        requiresGeneral: true,
        labelEn: 'Chaos Battle Standard Bearer', labelEs: 'Portaestandarte de Batalla del Caos',
        requiresLabelEn: 'a Chaos Lord, Hero, Champion or Sorcerer',
        requiresLabelEs: 'un Comandante, Héroe, Paladín o Hechicero del Caos',
      },
      // OLD-87, Reino del Caos p.107: "sólo si el General es un Caudillo o Shaman Hombre Bestia".
      // Khazrak and Gorthor are the book's named Beastman Lords (Gorthor is a Shaman too).
      {
        unitId: 'ch-beast-battle-standard',
        requiresAnyOf: ['ch-beastlord', 'ch-beast-chieftain', 'ch-beast-shaman', 'ch-khazrak', 'ch-gorthor'],
        requiresGeneral: true,
        labelEn: 'Beastman Battle Standard Bearer', labelEs: 'Portaestandarte de Batalla Hombre Bestia',
        requiresLabelEn: 'a Beastman Chieftain or Shaman',
        requiresLabelEs: 'un Caudillo o Shaman Hombre Bestia',
      },
    ],
  },
}
