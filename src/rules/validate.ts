import type { Army, Roster, RuleViolation } from '../data/types'
import type { Lang } from '../i18n/lang'
import {
  battleStandardFindings,
  compositionFindings,
  generalFindings,
  mustBeGeneralFindings,
  onePerArmyFindings,
  pointsLimitFindings,
} from './armyChecks'
import { warbandFindings } from './warbands'
import { championFindings, championRegimentFindings } from './champions'
import { entryFindings } from './entryChecks'
import { armyItemUniquenessFindings, godStandardFindings } from './magicItems'
import { toViolation, type Finding } from './messages'
import { dependencyFindings, ratioCapFindings, unitGroupFindings, unitMaxFindings } from './selectionChecks'

type RosterCheck = (roster: Roster, army: Army) => Finding[]

/** Every rule of the Muster Check, in the order its findings are listed. */
const CHECKS: RosterCheck[] = [
  pointsLimitFindings,
  generalFindings,
  mustBeGeneralFindings,
  battleStandardFindings,
  compositionFindings,
  unitMaxFindings,
  unitGroupFindings,
  ratioCapFindings,
  championFindings,
  championRegimentFindings,
  warbandFindings,
  dependencyFindings,
  (roster, army) => roster.entries.flatMap((e) => entryFindings(e, army, roster.entries)),
  onePerArmyFindings,
  (roster, army) => armyItemUniquenessFindings(roster.entries, army),
  (roster, army) => godStandardFindings(roster.entries, army),
]

/**
 * Validate a roster against 5th edition army-composition and
 * magic-item rules. Returns a list of violations (errors + warnings).
 *
 * Rule logic is language-free: each check returns typed findings
 * (rule id + params) and `messages.ts` renders the bilingual prose.
 * See research/composition-5e.md and research/magic-items-5e.md.
 */
export function validateRoster(roster: Roster, army: Army, lang: Lang = 'en'): RuleViolation[] {
  return CHECKS.flatMap((check) => check(roster, army)).map((found) => toViolation(found, lang))
}
