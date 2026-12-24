import { useSyncExternalStore } from 'react'
import type { Army, CompanionMagicItems, EquipmentOption, FixedExtra, MagicItem, MagicItemCategory, MountOption, ProfileBlock, StatLine, UnitProfile, UnitRole } from '../data/types'
import type { MagicLore, Spell } from '../data/lores'
import { RULE_PHRASE_ES } from './rulePhrases'
import { wizardLevelOf } from '../data/unitOptions'
import { findOptionRule } from '../data/rules'
import { EQUIPMENT_LIST, type KitItem } from '../data/equipmentList'
import { kitPoints } from '../rules/championKit'

export type Lang = 'en' | 'es'

const KEY = 'wfb-lang'

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === 'es' ? 'es' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = read()
const listeners = new Set<() => void>()

export function setLang(lang: Lang): void {
  current = lang
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    // ignore — persistence is best-effort
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Reactive language hook. Returns the current language and a setter. */
export function useLang(): [Lang, (l: Lang) => void] {
  const lang = useSyncExternalStore(subscribe, () => current, () => current)
  return [lang, setLang]
}

// --- Name resolvers (fall back to the English name when no translation) ---
export const unitName = (u: UnitProfile, lang: Lang): string =>
  lang === 'es' ? u.nameEs ?? u.name : u.name
export const armyName = (a: Army, lang: Lang): string =>
  lang === 'es' ? a.nameEs ?? a.name : a.name
export const mountName = (m: MountOption, lang: Lang): string =>
  lang === 'es' ? m.nameEs ?? m.name : m.name
export const profileName = (p: ProfileBlock, lang: Lang): string =>
  lang === 'es' ? p.nameEs ?? p.name : p.name
export const companionName = (c: CompanionMagicItems, lang: Lang): string =>
  lang === 'es' ? c.nameEs ?? c.name : c.name
export const fixedExtraName = (x: FixedExtra, lang: Lang): string =>
  lang === 'es' ? x.nameEs ?? x.name : x.name

// --- Bilingual labels ---
const ROLE_LABEL: Record<Lang, Record<UnitRole, string>> = {
  en: {
    character: 'Characters',
    regiment: 'Regiments',
    warmachine: 'War Machines',
    monster: 'Monsters',
    chariot: 'Chariots',
  },
  es: {
    character: 'Personajes',
    regiment: 'Regimientos',
    warmachine: 'Máquinas de Guerra',
    monster: 'Monstruos',
    chariot: 'Carros',
  },
}

/**
 * Stat-column headers. The KEY (M/WS/BS/…) is always the StatLine property used
 * for lookup; the displayed label is localized (Spanish uses M/HA/HP/F/R/H/I/A/L).
 */
export const STAT_LABEL: Record<Lang, Record<keyof StatLine, string>> = {
  en: { M: 'M', WS: 'WS', BS: 'BS', S: 'S', T: 'T', W: 'W', I: 'I', A: 'A', Ld: 'Ld' },
  es: { M: 'M', WS: 'HA', BS: 'HP', S: 'F', T: 'R', W: 'H', I: 'I', A: 'A', Ld: 'L' },
}

// --- Display groups (split named "special characters" into their own group) ---
export type DisplayGroup = UnitRole | 'specialCharacter'

const SPECIAL_CHAR_RE = /^special character/i

/** A model is a named special character if flagged, or (by convention) its
 * first/any special rule begins with "Special character". Display-only. */
export const isSpecialChar = (u: UnitProfile): boolean =>
  u.isSpecialCharacter ?? (u.specialRules?.some((r) => SPECIAL_CHAR_RE.test(r)) ?? false)

/** Which display group a unit belongs to (special characters split out). */
export const unitGroup = (u: UnitProfile): DisplayGroup =>
  isSpecialChar(u) ? 'specialCharacter' : u.role

/** Display order including the special-characters group. */
export const GROUP_ORDER: DisplayGroup[] = [
  'character',
  'specialCharacter',
  'regiment',
  'warmachine',
  'monster',
  'chariot',
]

export const GROUP_LABEL: Record<Lang, Record<DisplayGroup, string>> = {
  en: { ...ROLE_LABEL.en, specialCharacter: 'Special Characters' },
  es: { ...ROLE_LABEL.es, specialCharacter: 'Personajes Especiales' },
}

/** Display order for grouping magic items in the editor. */
export const CATEGORY_ORDER: MagicItemCategory[] = [
  'weapon',
  'armour',
  'shield',
  'talisman',
  'ward',
  'arcane',
  'enchanted',
  'banner',
  'boundSpell',
  'other',
]

export const CATEGORY_LABEL: Record<Lang, Record<MagicItemCategory, string>> = {
  en: {
    weapon: 'Magic Weapon',
    armour: 'Magic Armour',
    shield: 'Magic Shield',
    ward: 'Talisman / Ward',
    banner: 'Magic Standard',
    boundSpell: 'Bound Spell',
    talisman: 'Talisman',
    enchanted: 'Enchanted Item',
    arcane: 'Arcane Item',
    other: 'Other',
  },
  es: {
    weapon: 'Arma Mágica',
    armour: 'Armadura Mágica',
    shield: 'Escudo Mágico',
    ward: 'Talismán / Salvación',
    banner: 'Estandarte Mágico',
    boundSpell: 'Hechizo Ligado',
    talisman: 'Talismán',
    enchanted: 'Objeto Encantado',
    arcane: 'Objeto Arcano',
    other: 'Otro',
  },
}

/** UI string dictionary. Keys are stable; values are looked up by language. */
const STRINGS = {
  appTitle: { en: 'Old Battle — 5th Edition', es: 'Old Battle — 5ª Edición' },
  appSub: { en: 'Army Builder', es: 'Creador de Ejércitos' },
  footer: {
    en: 'Unofficial fan-made tool · not affiliated with any game publisher · 5th edition (1996) rules',
    es: 'Herramienta no oficial de aficionados · sin relación con ninguna editorial del juego · reglas de 5ª edición (1996)',
  },
  saveFailed: {
    en: 'Could not save your lists — device storage is full or unavailable. Changes will be lost when you close the app.',
    es: 'No se pudieron guardar tus listas: el almacenamiento del dispositivo está lleno o no disponible. Los cambios se perderán al cerrar la aplicación.',
  },
  listsDamaged: {
    en: 'Part of your saved lists was damaged and could not be read. Everything readable was kept; check your lists for missing units.',
    es: 'Parte de tus listas guardadas estaba dañada y no se pudo leer. Se ha conservado todo lo legible; revisa si falta alguna unidad.',
  },
  savingHeld: {
    en: 'Part of your saved lists is damaged, and there is no room to keep a copy of the original. Your changes are not being saved, so that the original is not lost.',
    es: 'Parte de tus listas guardadas está dañada y no hay espacio para guardar una copia del original. Tus cambios no se están guardando, para no perder el original.',
  },
  listsUnreadable: {
    en: 'Your browser did not let the app read your saved lists. Nothing you do now is saved, so that they are not overwritten. Reload the page to try again.',
    es: 'El navegador no ha dejado leer tus listas guardadas. Nada de lo que hagas ahora se guarda, para no sobrescribirlas. Recarga la página para volver a intentarlo.',
  },
  reload: { en: 'Reload', es: 'Recargar' },
  discardDamaged: { en: 'Save without the damaged part', es: 'Guardar sin la parte dañada' },
  // Dialogs
  close: { en: 'Close', es: 'Cerrar' },
  // Home
  yourLists: { en: 'Your Army Lists', es: 'Tus Listas de Ejército' },
  homeBlurb: {
    en: 'Build a 5th edition army and let the muster-sergeant check your composition.',
    es: 'Crea un ejército de 5ª edición y deja que el sargento de revista compruebe tu composición.',
  },
  newList: { en: '+ New Army List', es: '+ Nueva Lista de Ejército' },
  noLists: { en: 'No army lists yet.', es: 'Aún no hay listas de ejército.' },
  musterFirst: { en: 'Muster your first army', es: 'Recluta tu primer ejército' },
  unit: { en: 'unit', es: 'unidad' },
  units: { en: 'units', es: 'unidades' },
  duplicateList: { en: 'Duplicate list', es: 'Duplicar lista' },
  copyOf: { en: 'Copy of', es: 'Copia de' }, // used as `${copyOf} name`
  deleteList: { en: 'Delete list', es: 'Eliminar lista' },
  delete: { en: 'Delete', es: 'Eliminar' },
  confirmDelete: { en: 'Delete', es: '¿Eliminar' }, // used as `${confirmDelete} "name"?`
  // Backup file
  saveToFile: { en: 'Save all to a file', es: 'Guardar todo en un archivo' },
  loadFromFile: { en: 'Load from a file', es: 'Cargar desde un archivo' },
  fromFile: { en: '(from file)', es: '(del archivo)' }, // used as `name ${fromFile}`
  savedOn: { en: 'Saved on', es: 'Guardado el' }, // used as `${savedOn} date`
  restoreNew: { en: 'New', es: 'Nuevas' },
  restoreSame: { en: 'Already here, skipped', es: 'Ya las tienes, se omiten' },
  restoreCopy: { en: 'Different from yours, added as a copy', es: 'Distintas de las tuyas, se añaden como copia' },
  restoreAdd: { en: 'Add', es: 'Añadir' }, // used as `${restoreAdd} 3 ${restoreLists}`
  restoreList: { en: 'list', es: 'lista' },
  restoreLists: { en: 'lists', es: 'listas' },
  restoreNothing: { en: 'You already have every list in this file.', es: 'Ya tienes todas las listas de este archivo.' },
  restoreNothingReadable: {
    en: 'You already have every list that could be read.',
    es: 'Ya tienes todas las listas que se pudieron leer.',
  },
  restoreDamaged: {
    en: 'Part of this file is damaged and could not be read. What could be read is shown here; some units may be missing.',
    es: 'Parte de este archivo está dañada y no se pudo leer. Aquí se muestra lo que sí se pudo leer; puede faltar alguna unidad.',
  },
  notBackup: { en: 'This file is not an Old Battle backup.', es: 'Este archivo no es una copia de seguridad de Old Battle.' },
  newerBackup: {
    en: 'This file comes from a newer version of Old Battle. Update the app to load it.',
    es: 'Este archivo viene de una versión más reciente de Old Battle. Actualiza la aplicación para cargarlo.',
  },
  emptyBackup: { en: 'There are no lists in this file.', es: 'No hay listas en este archivo.' },
  damagedBackup: {
    en: 'The lists in this file are damaged and could not be read.',
    es: 'Las listas de este archivo están dañadas y no se pudieron leer.',
  },
  bigBackup: {
    en: 'This file is too big to load. The limit is 5 MB.',
    es: 'Este archivo es demasiado grande para cargarlo. El límite es de 5 MB.',
  },
  unopenedBackup: {
    en: 'The file could not be opened. Try choosing it again.',
    es: 'No se pudo abrir el archivo. Prueba a elegirlo otra vez.',
  },
  // Support / donate
  supportTitle: { en: 'Support this project', es: 'Apoya este proyecto' },
  supportBlurb: {
    en: 'Old Battle is a free, ad-free fan project built in my spare time. If it helps you muster your armies, you can buy me a coffee — it keeps the project going.',
    es: 'Old Battle es un proyecto de aficionados gratuito y sin anuncios, hecho en mi tiempo libre. Si te ayuda a reclutar tus ejércitos, puedes invitarme a un café: así sigue adelante.',
  },
  donateCoffee: { en: '☕ Buy me a coffee', es: '☕ Invítame a un café' },
  // NewList
  newListTitle: { en: 'New Army List', es: 'Nueva Lista de Ejército' },
  army: { en: 'Army', es: 'Ejército' },
  listName: { en: 'List name', es: 'Nombre de la lista' },
  listNamePlaceholder: { en: 'e.g. The Reikland Vanguard', es: 'p. ej. La Vanguardia de Reikland' },
  pointsLimit: { en: 'Points limit', es: 'Límite de puntos' },
  cancel: { en: 'Cancel', es: 'Cancelar' },
  createEdit: { en: 'Create & Edit', es: 'Crear y Editar' },
  // Editor
  lists: { en: '← Lists', es: '← Listas' },
  backToLists: { en: '← Back to lists', es: '← Volver a las listas' },
  limit: { en: 'Limit', es: 'Límite' },
  export: { en: 'Export', es: 'Exportar' },
  yourArmy: { en: 'Your Army', es: 'Tu Ejército' },
  noUnitsYet: {
    en: 'No units yet. Press “+ Add unit” to choose the first one.',
    es: 'Aún no hay unidades. Pulsa «+ Añadir unidad» para elegir la primera.',
  },
  addUnits: { en: 'Add Units', es: 'Añadir Unidades' },
  addUnit: { en: '+ Add unit', es: '+ Añadir unidad' },
  searchUnits: { en: 'Search units…', es: 'Buscar unidades…' },
  noUnitsMatch: { en: 'No units match your search.', es: 'Ninguna unidad coincide con la búsqueda.' },
  listNotFound: { en: 'This army list could not be found.', es: 'No se ha encontrado esta lista de ejército.' },
  unknownArmy: { en: 'Unknown army', es: 'Ejército desconocido' },
  // SummaryPanel
  left: { en: 'left', es: 'restantes' },
  over: { en: 'over', es: 'de más' },
  characters: { en: 'Characters', es: 'Personajes' },
  regiments: { en: 'Regiments', es: 'Regimientos' },
  warMachinesChariots: { en: 'War machines & chariots', es: 'Máquinas de guerra y carros' },
  monsters: { en: 'Monsters', es: 'Monstruos' },
  musterCheck: { en: 'Muster Check', es: 'Revista de Tropas' },
  allClear: { en: 'All clear', es: 'Todo en orden' },
  obeysRules: {
    en: 'This army obeys the 5th edition composition rules. March to war!',
    es: 'Este ejército cumple las reglas de composición de 5ª edición. ¡A la guerra!',
  },
  error: { en: 'error', es: 'error' },
  errors: { en: 'errors', es: 'errores' },
  warning: { en: 'warning', es: 'aviso' },
  warnings: { en: 'warnings', es: 'avisos' },
  // EntryRow
  general: { en: 'General', es: 'General' },
  makeGeneral: { en: '★ Make General', es: '★ Nombrar General' },
  battleStandard: { en: 'Battle Standard Bearer', es: 'Portaestandarte de Batalla' },
  makeBSB: { en: 'Make Battle Standard Bearer', es: 'Nombrar Portaestandarte de Batalla' },
  removeBSB: { en: 'Remove Battle Standard Bearer', es: 'Quitar Portaestandarte de Batalla' },
  specialAbilities: { en: 'Special Abilities', es: 'Habilidades Especiales' },
  models: { en: 'Models', es: 'Miniaturas' },
  fewerModels: { en: 'One model fewer', es: 'Una miniatura menos' },
  moreModels: { en: 'One model more', es: 'Una miniatura más' },
  min: { en: 'min', es: 'mín' },
  wizardLevel: { en: 'Wizard Level', es: 'Nivel de Hechicero' },
  loreOfMagic: { en: 'Lore of Magic', es: 'Saber de Magia' },
  spells: { en: 'Spells', es: 'Hechizos' },
  level1: { en: 'Level 1', es: 'Nivel 1' },
  options: { en: 'Options', es: 'Opciones' },
  mount: { en: 'Mount', es: 'Montura' },
  rider: { en: 'Rider', es: 'Jinete' },
  onFoot: { en: 'On foot', es: 'A pie' },
  magicItems: { en: 'Magic Items', es: 'Objetos Mágicos' },
  selectedItems: { en: 'Selected', es: 'Seleccionados' },
  // OLD-63: items and extras a special character's own page always gives him.
  fixedItem: { en: 'fixed', es: 'fijo' },
  includedInCost: { en: 'included', es: 'incluido' },
  fixedEquipment: { en: 'Fixed equipment', es: 'Equipo fijo' },
  leadsRegiment: { en: 'Leads', es: 'Dirige' },
  chooseRegiment: { en: 'Choose a regiment', es: 'Elige un regimiento' },
  noRegimentToLead: { en: 'No regiment in the list this champion can lead.', es: 'No hay en la lista ningún regimiento que pueda dirigir.' },
  regimentKit: { en: 'Kit of the regiment', es: 'Equipo del regimiento' },
  // Enanos p.81: a Dwarf special character may leave his items out.
  ownEquipment: { en: 'Own equipment (may be left out)', es: 'Equipo propio (se puede dejar)' },
  // OLD-69: an item a special character's page does not let him take.
  itemNotForCharacter: { en: 'Not available to this character', es: 'Este personaje no puede llevarlo' },
  bannerBsbOnly: {
    en: 'Only the Battle Standard Bearer may carry a magic standard',
    es: 'Sólo el Portaestandarte de Batalla puede portar un estandarte mágico',
  },
  magicStandard: { en: 'Magic Standard', es: 'Estandarte Mágico' },
  magicStandardNone: { en: 'No magic standard', es: 'Sin estandarte mágico' },
  magicStandardNeedsBearer: {
    en: 'Add a Standard Bearer to carry a magic standard.',
    es: 'Añade un Portaestandarte para llevar un estandarte mágico.',
  },
  searchItems: { en: 'Search items…', es: 'Buscar objetos…' },
  maxPts: { en: 'max pts', es: 'máx ptos' },
  noItemsMatch: { en: 'No items match the filter.', es: 'Ningún objeto coincide con el filtro.' },
  noOptions: { en: 'No options for this unit.', es: 'Esta unidad no tiene opciones.' },
  remove: { en: 'Remove', es: 'Quitar' },
  removed: { en: 'Removed:', es: 'Se ha quitado:' },
  undo: { en: 'Undo', es: 'Deshacer' },
  duplicate: { en: 'Duplicate', es: 'Duplicar' },
  moveUp: { en: 'Move up', es: 'Subir' },
  moveDown: { en: 'Move down', es: 'Bajar' },
  unknownUnit: { en: 'Unknown unit', es: 'Unidad desconocida' },
  perModel: { en: '/model', es: '/miniatura' },
  // OLD-63: the unit price of a counted option ("+5 each" hounds).
  each: { en: 'each', es: 'c/u' },
  pts: { en: 'pts', es: 'ptos' },
  // ExportDialog
  exportTitle: { en: 'Export Army List', es: 'Exportar Lista de Ejército' },
  unitDetails: { en: 'Unit Details', es: 'Detalle de Unidades' },
  print: { en: 'Print', es: 'Imprimir' },
  copied: { en: 'Copied!', es: '¡Copiado!' },
  copyClipboard: { en: 'Copy to clipboard', es: 'Copiar al portapapeles' },
} as const

export type StringKey = keyof typeof STRINGS

export function t(key: StringKey, lang: Lang): string {
  return STRINGS[key][lang]
}

// --- Data-string resolvers (special rules, options, magic items) ---

/** Translate a unit special-ability tag. Falls back to the English text. */
export const ruleText = (phrase: string, lang: Lang): string =>
  lang === 'es' ? RULE_PHRASE_ES[phrase] ?? phrase : phrase

/** Spanish names for the common (English-named) equipment options. */
const OPTION_ES: Record<string, string> = {
  Shield: 'Escudo',
  // OLD-63: Thorgrim's Throne (Enanos p.94), a player choice.
  'Throne of Power': 'Trono del Poder',
  'Hunting Hounds': 'Mastines de Caza',
  // OLD-63: Stürmjarl's card prices (Norsca PDF 32, 35); Mydas's bodyguard (Dogs of War p.65).
  'Item-card prices (Gift of Loki 50, Runes 75)': 'Precios de las cartas (Don de Loki 50, Runas 75)',
  // OLD-63: High Elf and Lizardmen special characters' page items (Altos Elfos pp.82-94, Lizardmen pp.79-89), a player choice.
  'Items not included in the headline cost': 'Objetos no incluidos en el coste de cabecera',
  'Extra bodyguards': 'Guardaespaldas adicionales',
  // OLD-71: the Paymaster's retinue (Mercenarios p.28).
  'Money Lender': 'Prestamista',
  // OLD-76: unit officers of Marauders, Marauder Horsemen and Chaos Hounds (Reino del Caos pp.103-105).
  'Officer: Chaos Warrior': 'Oficial: Guerrero del Caos',
  'Officer: Chaos Knight': 'Oficial: Caballero del Caos',
  'Officer: Chaos Warrior keeper': 'Oficial: Guerrero del Caos cuidador',
  'Officer: Chaos armour': 'Oficial: Armadura del Caos',
  'Officer: Chaos armour (replaces heavy armour)': 'Oficial: Armadura del Caos (sustituye a la Pesada)',
  'Officer: two-handed weapon': 'Oficial: arma a dos manos',
  'Officer: halberd': 'Oficial: alabarda',
  'Officer: additional hand weapon': 'Oficial: arma de mano adicional',
  'Officer: shield': 'Oficial: escudo',
  'Bodyguard (5 models)': 'Guardia (5 miniaturas)',
  'Bodyguard shields': 'Escudos de la guardia',
  'Bodyguard standard bearer': 'Portaestandarte de la guardia',
  'Bodyguard musician': 'Músico de la guardia',
  Shields: 'Escudos',
  'Shields (both crew)': 'Escudos (ambos tripulantes)',
  'Light armour': 'Armadura ligera',
  'Master of Sorcery (Level 1)': 'Maestro de la Hechicería (Nivel 1)',
  'Master of Sorcery (Level 2)': 'Maestro de la Hechicería (Nivel 2)',
  'Master of Sorcery (Level 3)': 'Maestro de la Hechicería (Nivel 3)',
  'Master of Sorcery (Level 4)': 'Maestro de la Hechicería (Nivel 4)',
  'Javelins and shields': 'Jabalinas y escudos',
  'Crew light armour': 'Armadura ligera (dotación)',
  'Heavy armour': 'Armadura pesada',
  'Heavy armour (both crew)': 'Armadura pesada (ambos tripulantes)',
  'Heavy armour (Ithilmar)': 'Armadura pesada (Ithilmar)',
  Spear: 'Lanza',
  Spears: 'Lanzas',
  Halberd: 'Alabarda',
  Halberds: 'Alabardas',
  'Great weapon': 'Arma a dos manos',
  'Two-handed weapon': 'Arma a dos manos',
  'Two-handed weapons': 'Armas a dos manos',
  'Weapons with two hands': 'Armas a dos manos',
  'Double-handed sword or axe': 'Espada o hacha a dos manos',
  'Additional hand weapon': 'Arma de mano adicional',
  // OLD-28: the three Troll types (O&G p.86), a free choice rather than an upgrade.
  'Common Troll': 'Troll común',
  'River Troll': 'Troll de Río',
  'Stone Troll': 'Troll de Piedra',
  'Additional Skink crewman': 'Sirviente Skink adicional',
  Bow: 'Arco',
  Bows: 'Arcos',
  'Bow (Long bow)': 'Arco (arco largo)',
  Longbows: 'Arcos largos',
  'Longbows (upgrade from bows)': 'Arcos largos (mejora de arcos)',
  'Longbows (both crew)': 'Arcos largos (ambos tripulantes)',
  'Short bow': 'Arco corto',
  'Short bows': 'Arcos cortos',
  Crossbow: 'Ballesta',
  'Crossbow (instead of Bow)': 'Ballesta (en vez de arco)',
  'Repeater Crossbows': 'Ballestas de repetición',
  Slings: 'Hondas',
  Sling: 'Honda',
  Javelins: 'Jabalinas',
  Javelin: 'Jabalina',
  'Throwing stars': 'Estrellas arrojadizas',
  Nets: 'Redes',
  Handgun: 'Arma de fuego',
  Pistol: 'Pistola',
  Lance: 'Lanza',
  'Lance (mounted Knight)': 'Lanza (caballero montado)',
  'Lances (both crew)': 'Lanzas (ambos tripulantes)',
  'Cavalry lance': 'Lanza de caballería',
  'Cavalry lances': 'Lanzas de caballería',
  'Scythed wheels': 'Ruedas con cuchillas',
  // Chariot-mount nested options (O&G p.88)
  '3rd crewman': 'Tercer tripulante',
  '4th crewman': 'Cuarto tripulante',
  'Shields for crew': 'Escudos para la tripulación',
  'Short bows for crew': 'Arcos cortos para la tripulación',
  '3rd Giant Wolf': 'Tercer Lobo Gigante',
  Champion: 'Campeón',
  'Standard Bearer': 'Portaestandarte',
  Musician: 'Músico',
  'Barding for warhorse': 'Barda para caballo de guerra',
  'Barding (steeds)': 'Barda (corceles)',
  'Barding (both Elven Steeds)': 'Barda (ambos Corceles Élficos)',
  'Nightmare barding': 'Barda de pesadilla',
  Barding: 'Barda',
  'Nightmare mount': 'Montura pesadilla',
  'Bretonnian Warhorse': 'Caballo de guerra bretoniano',
  'Barded Elven Steed': 'Corcel élfico con barda',
  'Extra 2 Elven Steeds': '2 corceles élficos adicionales',
  'Third crewman (light armour)': 'Tercer tripulante (armadura ligera)',
  'Rune of Stone (Paladin)': 'Runa de Piedra (Paladín)',
  'Poisoned arrows / javelins (S4)': 'Flechas / jabalinas envenenadas (F4)',
  'Poisoned arrows / javelin tips (S4)': 'Puntas de flecha / jabalina envenenadas (F4)',
  'Giant bow (range 36", S5, crewed by 2 Skinks)': 'Arco gigante (alcance 36", F5, dotación de 2 Skinks)',
  // Halflings (Citadel Journal 36)
  'Quilted jackets (count as light armour)': 'Chaquetas acolchadas (cuentan como armadura ligera)',
  'Corsets (count as light armour)': 'Corsés (cuentan como armadura ligera)',
  'Cleavers (double-handed weapons)': 'Cuchillos de carnicero (armas a dos manos)',
  'Additional hand weapon (+1 Attack)': 'Arma de mano adicional (+1 Ataque)',
  'Wizard Champion (Level 2)': 'Campeón Hechicero (Nivel 2)',
  'Additional Halfling crewman': 'Sirviente Mediano adicional',
  'Extra War Sheep to push': 'Oveja de Guerra adicional para empujar',
  'Extra Battle Ram to push': 'Carnero de Batalla adicional para empujar',
  'Bows for the crew': 'Arcos para la dotación',
  'Shields for the crew': 'Escudos para la dotación',
  // Norse (Citadel Journal 6-8)
  'Double-handed weapons': 'Armas a dos manos',
  'Crossbows': 'Ballestas',
  'Beastmaster (leads the pack)': 'Bestiario (lidera la manada)',
  'Light armour for the Beastmaster': 'Armadura ligera para el Bestiario',
  'Additional hand weapon for the Beastmaster': 'Arma de mano adicional para el Bestiario',
  'Double-handed weapons for the crew': 'Armas a dos manos para la dotación',
  'Spears for the crew': 'Lanzas para la dotación',
  'Light armour for the rider': 'Armadura ligera para el jinete',
  'Light armour for the Dwarf crew': 'Armadura ligera para la dotación Enana',
  // Chaos (Reino del Caos)
  Flail: 'Mangual',
  'Chaos armour': 'Armadura del Caos',
  'Mark of Khorne': 'Marca de Khorne',
  'Mark of Nurgle': 'Marca de Nurgle',
  'Mark of Slaanesh': 'Marca de Slaanesh',
  'Mark of Tzeentch': 'Marca de Tzeentch',
  'Steeds of Slaanesh': 'Corceles de Slaanesh',
  // Vampire Counts
  'Great Spectral Wolf': 'Gran Lobo Espectral',
}

/** Translate an equipment option label. Falls back to the stored name. */
export const optionText = (name: string, lang: Lang): string =>
  lang === 'es' ? OPTION_ES[name] ?? name : name

/** "Kit of the regiment: Shield, Light armour (+3)", or nothing for a champion with no kit to buy. */
export const kitLabel = (kit: KitItem[], lang: Lang): string | undefined =>
  kit.length === 0
    ? undefined
    : `${t('regimentKit', lang)}: ${kit
        .map((item) => (lang === 'es' ? EQUIPMENT_LIST[item].nameEs : EQUIPMENT_LIST[item].name))
        .join(', ')} (+${kitPoints(kit)})`

/** EN+ES name match for the unit / magic-item pickers, ignoring case and accents. */
export const matchesQuery = (x: { name: string; nameEs?: string }, q: string): boolean =>
  fold(`${x.name} ${x.nameEs ?? ''}`).includes(fold(q.trim()))

/** Lower case without accents, so "heroe" finds "Héroe". */
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Short label for a wizard-level option ("Level 3" / "Nivel 3"). */
export const wizardLevelLabel = (optionId: string, lang: Lang): string =>
  `${lang === 'es' ? 'Nivel' : 'Level'} ${wizardLevelOf(optionId) ?? ''}`

/** Resolve an option's localized description (e.g. Marks of Chaos). */
const optionDesc = (
  opt: { description?: string; descEs?: string },
  lang: Lang,
): string | undefined => (lang === 'es' ? opt.descEs ?? opt.description : opt.description)

/**
 * What an option's ⓘ explains: its own description when it has one (Marks of
 * Chaos…), otherwise the glossary article for the equipment it names (halberd,
 * flail, bows…). `kicker` is the article title, or undefined for an own
 * description. Undefined when there is nothing to explain.
 */
export const optionInfo = (
  opt: EquipmentOption,
  lang: Lang,
): { kicker?: string; body: string } | undefined => {
  const own = optionDesc(opt, lang)
  if (own) return { body: own }
  const rule = findOptionRule(opt)
  if (!rule) return undefined
  return lang === 'es' ? { kicker: rule.titleEs, body: rule.es } : { kicker: rule.titleEn, body: rule.en }
}

/** Resolve a magic item's localized name / description. */
export const magicItemName = (item: MagicItem, lang: Lang): string =>
  lang === 'es' ? item.nameEs ?? item.name : item.name
export const magicItemDesc = (item: MagicItem, lang: Lang): string | undefined =>
  lang === 'es' ? item.descEs ?? item.description : item.description

/** Resolve a lore's / spell's localized name and a spell's localized description. */
export const loreName = (lore: MagicLore, lang: Lang): string =>
  lang === 'es' ? lore.nameEs ?? lore.name : lore.name
export const spellName = (spell: Spell, lang: Lang): string =>
  lang === 'es' ? spell.nameEs ?? spell.name : spell.name
export const spellDesc = (spell: Spell, lang: Lang): string =>
  lang === 'es' ? spell.descEs ?? spell.description : spell.description
