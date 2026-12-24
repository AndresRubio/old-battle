import type { Roster } from '../data/types'
import type { BackupProblem, RestoreItem } from '../state/backup'
import { Modal } from './Modal'
import { rosterMeta } from './rosterMeta'
import { useLang, t } from '../i18n/lang'

/** What came of reading the file: a plan to confirm, or the reason there is none. */
export type RestoreResult =
  | { problem: BackupProblem | 'bigBackup' | 'unopenedBackup' }
  | { items: RestoreItem[]; savedAt: Date | undefined; damaged: boolean }

interface Props {
  result: RestoreResult
  onAdd: (rosters: Roster[]) => void
  onClose: () => void
}

const GROUPS = [
  { kind: 'new', title: 'restoreNew' },
  { kind: 'same', title: 'restoreSame' },
  { kind: 'copy', title: 'restoreCopy' },
] as const

/** Shows what loading a file would do. Nothing changes until the player confirms. */
export function RestoreDialog({ result, onAdd, onClose }: Props) {
  const [lang] = useLang()
  const close = (
    <button className="btn" onClick={onClose}>
      {t('close', lang)}
    </button>
  )

  if ('problem' in result) {
    return (
      <Modal title={t('loadFromFile', lang)} onClose={onClose}>
        <p>{t(result.problem, lang)}</p>
        <div className="button-row">{close}</div>
      </Modal>
    )
  }

  const { items, savedAt, damaged } = result
  const added = items.filter((i) => i.kind !== 'same').map((i) => i.roster)
  const date = savedAt?.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-GB', { dateStyle: 'long' })
  return (
    <Modal title={t('loadFromFile', lang)} onClose={onClose}>
      {date && (
        <p className="muted">
          {t('savedOn', lang)} {date}
        </p>
      )}
      {damaged && <p className="save-warning">{t('restoreDamaged', lang)}</p>}
      <div className="restore-groups">
        {GROUPS.map(({ kind, title }) => {
          const group = items.filter((i) => i.kind === kind)
          return (
            group.length > 0 && (
              <section key={kind} className="restore-group">
                <h4 className="entry-group-title">{t(title, lang)}</h4>
                <ul>
                  {group.map(({ roster }, i) => (
                    <li key={i}>
                      <span className="restore-name">{roster.name}</span>
                      <span className="roster-card-meta">{rosterMeta(roster, lang)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )
          )
        })}
      </div>
      {added.length === 0 && <p>{t(damaged ? 'restoreNothingReadable' : 'restoreNothing', lang)}</p>}
      <div className="button-row">
        {added.length === 0 ? (
          close
        ) : (
          <>
            <button className="btn" onClick={onClose}>
              {t('cancel', lang)}
            </button>
            <button className="btn btn-primary" onClick={() => onAdd(added)}>
              {t('restoreAdd', lang)} {added.length} {t(added.length === 1 ? 'restoreList' : 'restoreLists', lang)}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
