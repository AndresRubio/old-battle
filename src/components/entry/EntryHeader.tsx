import type { ReactNode } from 'react'
import type { RosterEntry, UnitProfile } from '../../data/types'
import { hasUnitSize } from '../../data/unitSize'
import type { EntryActions } from '../../state/rosterOps'
import { t, unitName, useLang } from '../../i18n/lang'

interface ActionButtonProps {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: ReactNode
}

function ActionButton({ label, onClick, disabled, danger, children }: ActionButtonProps) {
  return (
    <button
      className={`btn btn-ghost btn-sm entry-btn${danger ? ' btn-danger' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      {children}
    </button>
  )
}

interface Props {
  entry: RosterEntry
  unit: UnitProfile
  points: number
  open: boolean
  onToggleOpen: () => void
  actions: EntryActions
  canMoveUp: boolean
  canMoveDown: boolean
}

/** The line that is always visible: name, price and the move / duplicate / remove buttons. */
export function EntryHeader({ entry, unit, points, open, onToggleOpen, actions, canMoveUp, canMoveDown }: Props) {
  const [lang] = useLang()
  return (
    <div className="entry-main">
      <button className="entry-expand" onClick={onToggleOpen} title={unitName(unit, lang)}>
        <span className="entry-caret">{open ? '▾' : '▸'}</span>
        <span className="entry-name">
          {entry.isGeneral && <span className="general-star" title={t('general', lang)}>★</span>}
          {entry.isBSB && <span className="general-star" title={t('battleStandard', lang)}>⚑</span>}
          {hasUnitSize(unit) ? `${entry.size}× ` : ''}
          {unitName(unit, lang)}
        </span>
      </button>
      <span className="entry-pts">{points} {t('pts', lang)}</span>
      <div className="entry-actions">
        <ActionButton label={t('moveUp', lang)} onClick={actions.moveUp} disabled={!canMoveUp}>▲</ActionButton>
        <ActionButton label={t('moveDown', lang)} onClick={actions.moveDown} disabled={!canMoveDown}>▼</ActionButton>
        <ActionButton label={t('duplicate', lang)} onClick={actions.duplicate}>⧉</ActionButton>
        <ActionButton label={t('remove', lang)} onClick={actions.remove} danger>✕</ActionButton>
      </div>
    </div>
  )
}
