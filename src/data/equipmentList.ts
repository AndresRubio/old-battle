/**
 * The Equipment List every army book prints with the same prices. A regiment
 * champion is "armado y equipado como el resto de la unidad (ver la Lista de
 * Equipo para el valor en puntos del equipo)" (Elfos Silvanos p.65): he pays
 * these prices, which are not always what his regiment pays per model (cavalry
 * pays double, Goblins half).
 */
export type KitItem =
  | 'hand-weapon' | 'great-weapon' | 'halberd' | 'spear' | 'lance' | 'flail'
  | 'bow' | 'short-bow' | 'longbow' | 'crossbow' | 'repeater-crossbow' | 'javelin' | 'sling' | 'handgun' | 'pistol'
  | 'shield' | 'light-armour' | 'heavy-armour' | 'barding' | 'poison'
  | 'throwing-stars' | 'nets'

export const EQUIPMENT_LIST: Record<KitItem, { points: number; name: string; nameEs: string }> = {
  'hand-weapon': { points: 1, name: 'Additional hand weapon', nameEs: 'Arma de mano adicional' },
  'great-weapon': { points: 2, name: 'Two-handed weapon', nameEs: 'Arma a dos manos' },
  halberd: { points: 2, name: 'Halberd', nameEs: 'Alabarda' },
  spear: { points: 1, name: 'Spear', nameEs: 'Lanza' },
  lance: { points: 2, name: 'Cavalry lance', nameEs: 'Lanza de caballería' },
  flail: { points: 1, name: 'Flail', nameEs: 'Flagelo' },
  bow: { points: 2, name: 'Bow', nameEs: 'Arco' },
  'short-bow': { points: 1, name: 'Short bow', nameEs: 'Arco corto' },
  longbow: { points: 3, name: 'Longbow', nameEs: 'Arco largo' },
  crossbow: { points: 3, name: 'Crossbow', nameEs: 'Ballesta' },
  // Elfos Oscuros p.48. The books that print 4 mark it as not used by their army.
  'repeater-crossbow': { points: 3, name: 'Repeater crossbow', nameEs: 'Ballesta de repetición' },
  javelin: { points: 1, name: 'Javelin', nameEs: 'Jabalina' },
  sling: { points: 1, name: 'Sling', nameEs: 'Honda' },
  handgun: { points: 3, name: 'Firearm', nameEs: 'Arma de fuego' },
  pistol: { points: 2, name: 'Pistol', nameEs: 'Pistola' },
  shield: { points: 1, name: 'Shield', nameEs: 'Escudo' },
  'light-armour': { points: 2, name: 'Light armour', nameEs: 'Armadura ligera' },
  'heavy-armour': { points: 3, name: 'Heavy armour', nameEs: 'Armadura pesada' },
  barding: { points: 4, name: 'Barding', nameEs: 'Barda' },
  // Hombres Lagarto p.75: a champion's own poison costs +1.
  poison: { points: 1, name: 'Poisoned tips', nameEs: 'Puntas envenenadas' },
  // Priced only in the Skaven Sewer Runners' own entry.
  'throwing-stars': { points: 1, name: 'Throwing stars', nameEs: 'Estrellas lanzables' },
  nets: { points: 1, name: 'Nets', nameEs: 'Redes' },
}

/**
 * The regiment options that arm its models, by option id. `null` is an option the
 * champion does not copy (a howdah's crew). `assertArmyIntegrity` rejects a
 * per-model option of a champion's regiment that is missing here.
 */
export const KIT_OF_OPTION: Record<string, KitItem | null> = {
  'add-hand-weapon': 'hand-weapon', 'extra-hand-weapon': 'hand-weapon',
  'two-hand': 'great-weapon', 'double-handed': 'great-weapon', 'great-weapon': 'great-weapon',
  // Halflings: cleavers are double-handed weapons, jackets and corsets count as light armour.
  cleavers: 'great-weapon', 'quilted-jackets': 'light-armour', corsets: 'light-armour',
  halberd: 'halberd', spear: 'spear', spears: 'spear', 'cav-lance': 'lance', flail: 'flail',
  bow: 'bow', bows: 'bow', 'short-bow': 'short-bow', 'short-bows': 'short-bow', longbow: 'longbow',
  crossbow: 'crossbow', crossbows: 'crossbow', rxbow: 'repeater-crossbow',
  javelin: 'javelin', javelins: 'javelin', slings: 'sling',
  shield: 'shield', 'light-armour': 'light-armour', 'heavy-armour': 'heavy-armour',
  barding: 'barding', 'nightmare-barding': 'barding', 'poison-tips': 'poison',
  'throwing-stars': 'throwing-stars', nets: 'nets',
  'extra-skink-crew': null, 'giant-bow': null,
}

/** Bought kit that takes the place of what the regiment came with. */
export const KIT_REPLACES: Partial<Record<KitItem, KitItem>> = {
  'heavy-armour': 'light-armour',
  longbow: 'bow',
  crossbow: 'bow',
  // The Dark Elf City Guard, spears or repeater crossbows.
  'repeater-crossbow': 'spear',
}
