import type { Army, RosterEntry, UnitProfile } from '../../data/types'
import { hasUnitSize } from '../../data/unitSize'
import { championKit, ledRegiment, possibleRegiments, type Regiment } from '../../rules/championKit'
import { kitLabel, t, unitName, useLang, type Lang } from '../../i18n/lang'

interface Props {
  entry: RosterEntry
  unit: UnitProfile
  army: Army
  entries: RosterEntry[]
  onSelect: (regimentEntryId: string | null) => void
}

/** "10× Archers", numbered when the roster has several of that unit. */
function regimentLabel(regiment: Regiment, all: Regiment[], lang: Lang): string {
  const alike = all.filter((r) => r.unit === regiment.unit)
  const number = alike.length > 1 ? ` (${alike.indexOf(regiment) + 1})` : ''
  return `${hasUnitSize(regiment.unit) ? `${regiment.entry.size}× ` : ''}${unitName(regiment.unit, lang)}${number}`
}

/** Which regiment a champion leads, and the kit he takes from it. */
export function RegimentPicker({ entry, unit, army, entries, onSelect }: Props) {
  const [lang] = useLang()
  // Slayer Paladins all join the one unit: there is nothing to choose.
  if (!unit.leads || unit.sharesRegiment) return null
  const regiments = possibleRegiments(unit, entries, army)
  const kit = kitLabel(championKit(entry, unit, entries, army), lang)
  return (
    <div className="opt-group">
      <label className="regiment-picker">
        <span className="opt-label">{t('leadsRegiment', lang)}</span>
        {regiments.length === 0 ? (
          <span className="muted small">{t('noRegimentToLead', lang)}</span>
        ) : (
          <select
            value={ledRegiment(entry, unit, entries, army)?.entry.id ?? ''}
            onChange={(e) => onSelect(e.target.value || null)}
          >
            <option value="">{t('chooseRegiment', lang)}</option>
            {regiments.map((r) => (
              <option key={r.entry.id} value={r.entry.id}>{regimentLabel(r, regiments, lang)}</option>
            ))}
          </select>
        )}
      </label>
      {kit && <p className="muted small">{kit}</p>}
    </div>
  )
}
