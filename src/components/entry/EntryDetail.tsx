import type { Army, RosterEntry, UnitProfile } from '../../data/types'
import { hasUnitSize } from '../../data/unitSize'
import { hasAnyOptions, partitionOptions } from '../../rules/entryView'
import type { EntryActions } from '../../state/rosterOps'
import { fixedExtraName, t, useLang } from '../../i18n/lang'
import { NumberInput } from '../NumberInput'
import type { OpenPopup } from './EntryPopup'
import { EntryProfiles, SpecialRules } from './EntryProfiles'
import type { ItemFilter } from './itemFilter'
import { CharacterItemPicker, CompanionItemPicker, MagicStandardPicker } from './MagicItemPickers'
import { MountPicker, UnitOptions } from './OptionLists'
import { LorePicker, WizardLevelPicker } from './WizardChoices'

interface PartProps {
  entry: RosterEntry
  unit: UnitProfile
  actions: EntryActions
}

function SizeStepper({ entry, unit, actions }: PartProps) {
  const [lang] = useLang()
  return (
    <div className="size-stepper">
      <span>{t('models', lang)}</span>
      <button className="btn btn-sm" aria-label={t('fewerModels', lang)} onClick={() => actions.changeSize(Math.max(1, entry.size - 1))}>
        −
      </button>
      <NumberInput min={1} value={entry.size} label={t('models', lang)} onChange={actions.changeSize} />
      <button className="btn btn-sm" aria-label={t('moreModels', lang)} onClick={() => actions.changeSize(entry.size + 1)}>
        +
      </button>
      {unit.minSize && <span className="muted small">{t('min', lang)} {unit.minSize}</span>}
    </div>
  )
}

/** Naming a character the General or the Battle Standard Bearer. */
function CharacterRoles({ entry, unit, actions }: PartProps) {
  const [lang] = useLang()
  if (!unit.isCharacter) return null
  return (
    <>
      {!entry.isGeneral && unit.canBeGeneral !== false && (
        <button className="btn btn-sm" onClick={actions.setGeneral}>
          {t('makeGeneral', lang)}
        </button>
      )}
      {unit.canBeBSB && unit.bsbPoints !== undefined && (
        <button className="btn btn-sm bsb-toggle" onClick={actions.toggleBSB}>
          {entry.isBSB ? t('removeBSB', lang) : `${t('makeBSB', lang)} (+${unit.bsbPoints})`}
        </button>
      )}
    </>
  )
}

function FixedExtras({ unit }: { unit: UnitProfile }) {
  const [lang] = useLang()
  if (!unit.fixedExtras?.length) return null
  return (
    <div className="opt-group fixed-extras">
      <span className="opt-label">{t('fixedEquipment', lang)}</span>
      <ul className="fixed-extra-list">
        {unit.fixedExtras.map((x) => (
          <li key={x.id}>
            {fixedExtraName(x, lang)} (+{x.points})
          </li>
        ))}
      </ul>
    </div>
  )
}

interface Props extends PartProps {
  army: Army
  itemFilter: ItemFilter
  /** Niblit's picker (OLD-72) narrows on its own, apart from the unit's. */
  companionFilter: ItemFilter
  onInfo: OpenPopup
}

/** The expanded card: profiles, rules and every choice the unit offers, in reading order. */
export function EntryDetail({ entry, unit, army, actions, itemFilter, companionFilter, onInfo }: Props) {
  const [lang] = useLang()
  const { levelOptions, toggleOptions, countedOptions } = partitionOptions(unit)
  const selectedMount = unit.mounts?.find((m) => m.id === entry.mountId)
  const part = { entry, unit, actions, onInfo }
  return (
    <div className="entry-detail">
      <EntryProfiles unit={unit} entry={entry} selectedMount={selectedMount} />
      <SpecialRules rules={unit.specialRules ?? []} onInfo={onInfo} />
      {hasUnitSize(unit) && <SizeStepper entry={entry} unit={unit} actions={actions} />}
      <CharacterRoles entry={entry} unit={unit} actions={actions} />
      <WizardLevelPicker entry={entry} levels={levelOptions} onSelect={actions.selectWizardLevel} />
      <LorePicker entry={entry} unit={unit} onSelect={actions.selectLore} onInfo={onInfo} />
      <UnitOptions {...part} toggles={toggleOptions} counted={countedOptions} />
      <MagicStandardPicker {...part} army={army} filter={itemFilter} />
      <MountPicker {...part} selectedMount={selectedMount} />
      <FixedExtras unit={unit} />
      {unit.isCharacter && <CharacterItemPicker {...part} army={army} filter={itemFilter} />}
      {unit.isCharacter && unit.companionMagicItems && (
        <CompanionItemPicker {...part} army={army} companion={unit.companionMagicItems} filter={companionFilter} />
      )}
      {!hasAnyOptions(unit) && <p className="muted small">{t('noOptions', lang)}</p>}
    </div>
  )
}
