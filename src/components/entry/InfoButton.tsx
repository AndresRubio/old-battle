import type { EquipmentOption } from '../../data/types'
import { optionInfo, useLang } from '../../i18n/lang'
import type { OpenPopup } from './EntryPopup'

interface Props {
  label: string
  onClick: () => void
}

/** The ⓘ control that opens a popup. Inside a label, it must not tick the label's own input. */
export function InfoButton({ label, onClick }: Props) {
  return (
    <button
      type="button"
      className="mi-info"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClick()
      }}
      title={label}
      aria-label={label}
    >
      ⓘ
    </button>
  )
}

/** The ⓘ of an equipment option, for the options that have a text to show. */
export function OptionInfoButton({ option, onInfo }: { option: EquipmentOption; onInfo: OpenPopup }) {
  const [lang] = useLang()
  if (!optionInfo(option, lang)) return null
  return (
    <InfoButton
      label={lang === 'es' ? 'Ver efecto' : 'View effect'}
      onClick={() => onInfo({ kind: 'option', option })}
    />
  )
}
