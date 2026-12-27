import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Roster, RosterEntry, UnitProfile } from '../data/types'
import type { useRosters } from '../state/useRosters'
import { getArmy } from '../data/armies'
import { addEntry, renameRoster, restoreEntry, setPointsLimit } from '../state/rosterOps'
import { findUnit } from '../rules/points'
import { SummaryPanel } from './SummaryPanel'
import { MusterCheck } from './MusterCheck'
import { AddUnitDialog } from './AddUnitDialog'
import { EntryList } from './EntryList'
import { ExportDialog } from './ExportDialog'
import { NumberInput } from './NumberInput'
import { StatusBar } from './StatusBar'
import { useLang, t, unitName } from '../i18n/lang'

interface Props {
  rosterId: string
  store: ReturnType<typeof useRosters>
  onBack: () => void
}

/** How long a removed entry can be brought back. */
const UNDO_MS = 8000

function CannotOpen({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const [lang] = useLang()
  return (
    <div className="editor">
      <button className="btn btn-ghost" onClick={onBack}>
        {t('backToLists', lang)}
      </button>
      <p className="muted">{children}</p>
    </div>
  )
}

interface TopProps {
  roster: Roster
  commit: (fn: (prev: Roster) => Roster) => void
  onBack: () => void
  onExport: () => void
}

/** The bar above the list: back, its name, its points limit and the export. */
function EditorTop({ roster, commit, onBack, onExport }: TopProps) {
  const [lang] = useLang()
  return (
    <div className="editor-top">
      <button className="btn btn-ghost" onClick={onBack}>
        {t('lists', lang)}
      </button>
      <input
        className="list-name-input"
        value={roster.name}
        onChange={(e) => commit((prev) => renameRoster(prev, e.target.value))}
        aria-label={t('listName', lang)}
      />
      <label className="limit-input">
        <span>{t('limit', lang)}</span>
        <NumberInput
          min={0}
          step={50}
          value={roster.pointsLimit}
          onChange={(n) => commit((prev) => setPointsLimit(prev, n))}
        />
        <span>{t('pts', lang)}</span>
      </label>
      <button className="btn" onClick={onExport}>
        {t('export', lang)}
      </button>
    </div>
  )
}

export function Editor({ rosterId, store, onBack }: Props) {
  // The store is the single source of truth — the editor renders the stored
  // roster and commits edits through the store's functional `update`, which
  // both composes same-tick edits and persists.
  const roster = store.get(rosterId)
  const [showExport, setShowExport] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [removed, setRemoved] = useState<{ entry: RosterEntry; nextId?: string } | null>(null)
  const summary = useRef<HTMLElement>(null)
  const { update } = store
  const [lang] = useLang()

  const commit = useCallback(
    (fn: (prev: Roster) => Roster) => update(rosterId, fn),
    [update, rosterId],
  )

  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [removed])

  if (!roster) return <CannotOpen onBack={onBack}>{t('listNotFound', lang)}</CannotOpen>

  const army = getArmy(roster.armyId)
  if (!army) return <CannotOpen onBack={onBack}>{t('unknownArmy', lang)} "{roster.armyId}".</CannotOpen>

  const onAdd = (unit: UnitProfile) => commit((prev) => addEntry(prev, unit))

  const removedUnit = removed && findUnit(army, removed.entry.unitId)

  return (
    <div className="editor-layout">
      <EditorTop roster={roster} commit={commit} onBack={onBack} onExport={() => setShowExport(true)} />

      <div className="editor-grid">
        <aside className="editor-aside" ref={summary}>
          <SummaryPanel roster={roster} army={army} />
          {roster.entries.length > 0 && <MusterCheck roster={roster} army={army} />}
        </aside>

        <div className="editor-roster">
          <div className="roster-head">
            <h3 className="section-title">{t('yourArmy', lang)} ({roster.entries.length})</h3>
            <button className="btn btn-primary add-unit-btn" onClick={() => setShowAdd(true)}>
              {t('addUnit', lang)}
            </button>
          </div>
          <EntryList roster={roster} army={army} commit={commit} onRemove={(entry, nextId) => setRemoved({ entry, nextId })} />
        </div>
      </div>

      {roster.entries.length > 0 && (
        <StatusBar roster={roster} army={army} onOpen={() => summary.current?.scrollIntoView({ behavior: 'smooth' })} />
      )}

      {removed && (
        <div className="undo-toast" role="status">
          <span>
            {t('removed', lang)} {removedUnit ? unitName(removedUnit, lang) : t('unknownUnit', lang)}
          </span>
          <button
            className="btn btn-sm"
            onClick={() => {
              commit((prev) => restoreEntry(prev, removed.entry, removed.nextId))
              setRemoved(null)
            }}
          >
            {t('undo', lang)}
          </button>
        </div>
      )}

      {showAdd && (
        <AddUnitDialog
          army={army}
          entries={roster.entries}
          onAdd={(unit) => {
            onAdd(unit)
            setShowAdd(false)
          }}
          onClose={() => setShowAdd(false)}
        />
      )}
      {showExport && <ExportDialog roster={roster} army={army} onClose={() => setShowExport(false)} />}
    </div>
  )
}
