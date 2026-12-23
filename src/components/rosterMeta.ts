import type { Roster } from '../data/types'
import { getArmy } from '../data/armies'
import { rosterTotalPoints } from '../rules/points'
import { t, armyName, type Lang } from '../i18n/lang'

/** The line under a list's name: its army, its points and how many units it has. */
export function rosterMeta(roster: Roster, lang: Lang): string {
  const army = getArmy(roster.armyId)
  const total = army ? rosterTotalPoints(roster.entries, army) : 0
  const units = t(roster.entries.length === 1 ? 'unit' : 'units', lang)
  return `${army ? armyName(army, lang) : roster.armyId} · ${total}/${roster.pointsLimit} ${t('pts', lang)} · ${roster.entries.length} ${units}`
}
