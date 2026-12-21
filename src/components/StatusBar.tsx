import type { Army, Roster } from '../data/types'
import { summarize } from '../rules/summary'
import { validateRoster } from '../rules/validate'
import { useLang, t } from '../i18n/lang'

interface Props {
  roster: Roster
  army: Army
  onOpen: () => void
}

/**
 * Points and verdict in one line at the foot of a narrow screen, where the side
 * column with the full summary scrolls away. Tapping it goes to that summary.
 */
export function StatusBar({ roster, army, onOpen }: Props) {
  const [lang] = useLang()
  const s = summarize(roster, army)
  const violations = validateRoster(roster, army, lang)
  const errors = violations.filter((v) => v.severity === 'error').length
  const warnings = violations.length - errors
  const clear = violations.length === 0

  return (
    <button className="status-bar" onClick={onOpen}>
      <span className={s.limit > 0 && s.total > s.limit ? 'status-over' : ''}>
        <strong>{s.total}</strong> / {s.limit} {t('pts', lang)}
      </span>
      <span className={`badge ${clear ? 'badge-ok' : 'badge-bad'}`}>
        {clear
          ? t('allClear', lang)
          : `${errors} ${t(errors === 1 ? 'error' : 'errors', lang)}, ${warnings} ${t(warnings === 1 ? 'warning' : 'warnings', lang)}`}
      </span>
    </button>
  )
}
