import type { EquipmentOption, MountOption, RosterEntry, UnitProfile } from '../../data/types'
import { hasUnitSize } from '../../data/unitSize'
import { signedPoints } from '../../rules/entryView'
import { countedOptionCount, mountOptionCost, unitOptionCost, unmetRequirement } from '../../rules/points'
import type { EntryActions } from '../../state/rosterOps'
import { optionText, t, useLang } from '../../i18n/lang'
import { MountSelector } from '../MountSelector'
import { NumberInput } from '../NumberInput'
import type { OpenPopup } from './EntryPopup'
import { OptionInfoButton } from './InfoButton'

interface CheckboxProps {
  option: EquipmentOption
  checked: boolean
  disabled?: boolean
  cost: number
  /** Printed after the price, e.g. "/model". */
  unitOfCost?: string
  onToggle: EntryActions['toggleOption']
  onInfo: OpenPopup
}

function OptionCheckbox({ option, checked, disabled, cost, unitOfCost = '', onToggle, onInfo }: CheckboxProps) {
  const [lang] = useLang()
  return (
    <label>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={() => onToggle(option.id)} />
      {optionText(option.name, lang)}
      {/* A free option shows no price (OLD-73): "(+0)" says nothing. */}
      {cost === 0 ? '' : ` (${signedPoints(cost)}${unitOfCost})`}
      <OptionInfoButton option={option} onInfo={onInfo} />
    </label>
  )
}

interface ListProps {
  entry: RosterEntry
  unit: UnitProfile
  options: EquipmentOption[]
  actions: EntryActions
  onInfo: OpenPopup
}

function ToggleOptions({ entry, unit, options, actions, onInfo }: ListProps) {
  const [lang] = useLang()
  const sized = hasUnitSize(unit)
  return (
    <div className="opt-checks">
      {options.map((o) => {
        const checked = entry.optionIds.includes(o.id)
        return (
          <OptionCheckbox
            key={o.id}
            option={o}
            checked={checked}
            disabled={!checked && Boolean(unmetRequirement(unit, o, entry.optionIds, entry.optionCounts))}
            cost={unitOptionCost(unit, o, entry.optionIds, entry.optionCounts)}
            unitOfCost={sized && !o.flat && !o.perCrewman ? t('perModel', lang) : ''}
            onToggle={actions.toggleOption}
            onInfo={onInfo}
          />
        )
      })}
    </div>
  )
}

/** Counted options (OLD-63): bought N times, each priced once per entry, e.g. Orion's hounds at +5 per hound. */
function CountedOptions({ entry, unit, options, actions, onInfo }: ListProps) {
  const [lang] = useLang()
  return (
    <div className="opt-counts">
      {options.map((o) => {
        const n = countedOptionCount(o, entry)
        return (
          <label key={o.id} className="counted-option">
            <span className="counted-name">{optionText(o.name, lang)}</span>
            <span className="counted-each">(+{o.pointsPerModel} {t('each', lang)})</span>
            <NumberInput
              min={0}
              empty={0}
              max={o.maxCount}
              value={n}
              disabled={n === 0 && Boolean(unmetRequirement(unit, o, entry.optionIds, entry.optionCounts))}
              onChange={(count) => actions.setOptionCount(o.id, count)}
            />
            <span className="counted-subtotal">{o.pointsPerModel * n} {t('pts', lang)}</span>
            <OptionInfoButton option={o} onInfo={onInfo} />
          </label>
        )
      })}
    </div>
  )
}

interface UnitOptionsProps extends Omit<ListProps, 'options'> {
  toggles: EquipmentOption[]
  counted: EquipmentOption[]
}

export function UnitOptions({ toggles, counted, ...rest }: UnitOptionsProps) {
  const [lang] = useLang()
  if (toggles.length === 0 && counted.length === 0) return null
  return (
    <div className="opt-group">
      <span className="opt-label">{t('options', lang)}</span>
      {toggles.length > 0 && <ToggleOptions options={toggles} {...rest} />}
      {counted.length > 0 && <CountedOptions options={counted} {...rest} />}
    </div>
  )
}

interface MountProps extends Omit<ListProps, 'options' | 'unit'> {
  mounts: MountOption[]
  /** He always rides one: no "on foot" choice. */
  required?: boolean
  selectedMount: MountOption | undefined
}

/** The mounts on offer, then the chosen one's own options. Its profile is shown by EntryProfiles. */
export function MountPicker({ entry, mounts, required, selectedMount, actions, onInfo }: MountProps) {
  const [lang] = useLang()
  if (mounts.length === 0) return null
  const labelId = `${entry.id}-mount-label`
  return (
    <div className="opt-group">
      <span className="opt-label" id={labelId}>{t('mount', lang)}</span>
      <MountSelector
        mounts={mounts}
        selectedId={entry.mountId}
        required={required}
        onSelect={actions.selectMount}
        lang={lang}
        name={entry.id}
        labelId={labelId}
      />
      {/* E.g. a chariot's extra crew, crew shields or scythed wheels. A perCrewman
          cost is the computed total for the mount's current crew count. */}
      {selectedMount?.options && selectedMount.options.length > 0 && (
        <div className="opt-checks mount-opt-checks">
          {selectedMount.options.map((o) => (
            <OptionCheckbox
              key={o.id}
              option={o}
              checked={entry.optionIds.includes(o.id)}
              cost={mountOptionCost(selectedMount, o, entry.optionIds)}
              onToggle={actions.toggleOption}
              onInfo={onInfo}
            />
          ))}
        </div>
      )}
    </div>
  )
}
