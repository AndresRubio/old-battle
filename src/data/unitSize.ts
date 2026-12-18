import type { UnitProfile } from './types'

/**
 * Whether an entry of this unit is a unit of `entry.size` models: priced per
 * model, with a size stepper, a command group unless `noCommand`, and a "3x"
 * prefix in the export. Every regiment is; a monster is when the book makes it
 * form units (`formsUnits`, e.g. Chaos Trolls, Reino del Caos p.118). Every
 * other entry is a single model, whatever size a stored roster carries.
 *
 * Role and size are separate questions: the role picks the composition
 * allowance, so a unit of Trolls still counts toward Monsters.
 */
export function hasUnitSize(unit: UnitProfile): boolean {
  return unit.role === 'regiment' || unit.formsUnits === true
}
