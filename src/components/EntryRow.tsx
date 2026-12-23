import { useState } from 'react'
import type { Army, RosterEntry, UnitProfile } from '../data/types'
import { t, useLang } from '../i18n/lang'
import { entryPoints, findUnit } from '../rules/points'
import type { EntryActions } from '../state/rosterOps'
import { EntryDetail } from './entry/EntryDetail'
import { EntryHeader } from './entry/EntryHeader'
import { EntryPopup, type PopupContent } from './entry/EntryPopup'
import { useItemFilter } from './entry/itemFilter'

interface Props {
  entry: RosterEntry
  army: Army
  /** The whole roster: a champion's price and choices depend on his regiment. */
  entries: RosterEntry[]
  /** The entry's whole write interface — see rosterOps.entryActions. */
  actions: EntryActions
  canMoveUp: boolean
  canMoveDown: boolean
}

export function EntryRow(props: Props) {
  const unit = findUnit(props.army, props.entry.unitId)
  return unit ? <KnownEntry {...props} unit={unit} /> : <UnknownEntry unitId={props.entry.unitId} onRemove={props.actions.remove} />
}

/**
 * An entry whose unit no longer exists in the army data (e.g. a saved roster
 * after a data update). An explicit, removable row: hidden, it would still count
 * toward validation with no way for the user to see or delete it.
 */
function UnknownEntry({ unitId, onRemove }: { unitId: string; onRemove: () => void }) {
  const [lang] = useLang()
  return (
    <li className="entry entry-unknown">
      <div className="entry-main">
        <span className="entry-name">
          <span className="v-icon">✖</span> {t('unknownUnit', lang)} “{unitId}”
        </span>
        <span className="entry-pts">—</span>
        <button className="btn btn-ghost btn-sm btn-danger" onClick={onRemove} title={t('remove', lang)}>
          ✕
        </button>
      </div>
    </li>
  )
}

function KnownEntry({ entry, unit, army, entries, actions, canMoveUp, canMoveDown }: Props & { unit: UnitProfile }) {
  const [open, setOpen] = useState(false)
  const [popup, setPopup] = useState<PopupContent | null>(null)
  const itemFilter = useItemFilter()
  const companionFilter = useItemFilter()
  return (
    <li className={`entry ${entry.isGeneral ? 'entry-general' : ''}`}>
      <EntryHeader
        entry={entry}
        unit={unit}
        points={entryPoints(entry, army, entries)}
        open={open}
        onToggleOpen={() => setOpen((o) => !o)}
        actions={actions}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
      />
      {open && (
        <EntryDetail
          entry={entry}
          unit={unit}
          army={army}
          entries={entries}
          actions={actions}
          itemFilter={itemFilter}
          companionFilter={companionFilter}
          onInfo={setPopup}
        />
      )}
      {popup && <EntryPopup content={popup} onClose={() => setPopup(null)} />}
    </li>
  )
}
