import type { EquipmentOption, RosterEntry, UnitProfile } from '../../data/types'
import { getLore, MAGIC_LORES, type MagicLore } from '../../data/lores'
import { availableLores } from '../../rules/entryView'
import type { EntryActions } from '../../state/rosterOps'
import { loreName, spellName, t, useLang, wizardLevelLabel } from '../../i18n/lang'
import type { OpenPopup } from './EntryPopup'
import { InfoButton } from './InfoButton'

interface LevelProps {
  entry: RosterEntry
  levels: EquipmentOption[]
  onSelect: EntryActions['selectWizardLevel']
}

export function WizardLevelPicker({ entry, levels, onSelect }: LevelProps) {
  const [lang] = useLang()
  if (levels.length === 0) return null
  const current = entry.optionIds.find((id) => levels.some((o) => o.id === id))
  return (
    <div className="opt-group">
      <span className="opt-label">{t('wizardLevel', lang)}</span>
      <div className="opt-radios">
        <label>
          <input type="radio" name={`${entry.id}-lvl`} checked={current === undefined} onChange={() => onSelect(null)} />
          {t('level1', lang)}
        </label>
        {levels.map((o) => (
          <label key={o.id}>
            <input type="radio" name={`${entry.id}-lvl`} checked={current === o.id} onChange={() => onSelect(o.id)} />
            {wizardLevelLabel(o.id, lang)} (+{o.pointsPerModel})
          </label>
        ))}
      </div>
    </div>
  )
}

interface LoreProps {
  entry: RosterEntry
  unit: UnitProfile
  onSelect: EntryActions['selectLore']
  onInfo: OpenPopup
}

export function LorePicker({ entry, unit, onSelect, onInfo }: LoreProps) {
  const [lang] = useLang()
  const loreIds = availableLores(unit, entry.optionIds)
  if (loreIds.length === 0) return null
  const selected = entry.loreId ? getLore(entry.loreId) : undefined
  return (
    <div className="opt-group">
      <span className="opt-label">{t('loreOfMagic', lang)}</span>
      <div className="opt-radios">
        {loreIds.map((id) => {
          const lore = MAGIC_LORES[id]
          if (!lore) return null
          return (
            <span key={id} className="lore-choice">
              <label>
                <input type="radio" name={`${entry.id}-lore`} checked={entry.loreId === id} onChange={() => onSelect(id)} />
                {loreName(lore, lang)}
              </label>
              <InfoButton
                label={`${t('spells', lang)} ${lang === 'es' ? 'de' : 'of'} ${loreName(lore, lang)}`}
                onClick={() => onInfo({ kind: 'lore', lore })}
              />
            </span>
          )
        })}
      </div>
      {selected && <SpellList lore={selected} onInfo={onInfo} />}
    </div>
  )
}

function SpellList({ lore, onInfo }: { lore: MagicLore; onInfo: OpenPopup }) {
  const [lang] = useLang()
  return (
    <div className="spell-list">
      <span className="opt-label">{t('spells', lang)}</span>
      <ul className="spell-rows">
        {lore.spells.map((spell, i) => (
          <li key={i} className="spell-row">
            <span className="spell-name-wrap">
              <span className="spell-name">{spellName(spell, lang)}</span>
              <InfoButton
                label={lang === 'es' ? 'Ver hechizo' : 'View spell'}
                onClick={() => onInfo({ kind: 'spell', spell, lore })}
              />
            </span>
            {spell.castingValue != null && (
              <span className="spell-cv" title={lang === 'es' ? 'Valor de lanzamiento' : 'Casting value'}>
                {spell.castingValue}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
