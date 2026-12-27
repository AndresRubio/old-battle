import type { Army, Roster, RosterEntry } from '../data/types'
import { entryActions, moveTarget } from '../state/rosterOps'
import { findUnit } from '../rules/points'
import { ENTRY_SECTIONS, entrySection } from '../rules/entryView'
import { EntryRow } from './EntryRow'
import { useLang, t } from '../i18n/lang'

interface Props {
  roster: Roster
  army: Army
  commit: (fn: (prev: Roster) => Roster) => void
  /** Called just before an entry goes, with the id of the entry after it. */
  onRemove: (entry: RosterEntry, nextId: string | undefined) => void
}

/** The roster's entries under the section headings of the Muster Check. */
export function EntryList({ roster, army, commit, onRemove }: Props) {
  const [lang] = useLang()
  const sectionOf = (entry: RosterEntry) => {
    const unit = findUnit(army, entry.unitId)
    return unit && entrySection(unit.role)
  }
  const unknown = roster.entries.filter((e) => sectionOf(e) === undefined)
  const renderRow = (entry: RosterEntry) => {
    const actions = entryActions(commit, army, entry.id)
    return (
      <EntryRow
        key={entry.id}
        entry={entry}
        army={army}
        entries={roster.entries}
        actions={{
          ...actions,
          remove: () => {
            onRemove(entry, roster.entries[roster.entries.indexOf(entry) + 1]?.id)
            actions.remove()
          },
        }}
        canMoveUp={moveTarget(roster, entry.id, -1, army) !== undefined}
        canMoveDown={moveTarget(roster, entry.id, 1, army) !== undefined}
      />
    )
  }

  if (roster.entries.length === 0) return <p className="muted">{t('noUnitsYet', lang)}</p>
  return (
    <div className="entry-list">
      {ENTRY_SECTIONS.map((section) => {
        const entries = roster.entries.filter((e) => sectionOf(e) === section)
        return (
          entries.length > 0 && (
            <div key={section} className="entry-group">
              <div className="entry-group-title">{t(section, lang)}</div>
              <ul className="entry-group-list">{entries.map(renderRow)}</ul>
            </div>
          )
        )
      })}
      {/* An entry whose unit no longer exists in the army data has no
          section. EntryRow still renders it as a removable "unknown
          unit" row, so it can't just be dropped. */}
      {unknown.length > 0 && <ul className="entry-group-list">{unknown.map(renderRow)}</ul>}
    </div>
  )
}
