import type { Roster } from '../data/types'
import { backupFileName, backupText } from '../state/backup'
import { canSaveFiles, saveTextFile } from '../state/saveFile'
import { LoadFromFile } from './LoadFromFile'
import { rosterMeta } from './rosterMeta'
import { useLang, t } from '../i18n/lang'

// Donation link.
const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/andres1319p'

interface Props {
  rosters: Roster[]
  onNew: () => void
  onOpen: (id: string) => void
  onDuplicate: (id: string, copyName: string) => void
  onDelete: (id: string) => void
  onAdd: (rosters: Roster[]) => void
  /** False while the app is not saving: lists loaded from a file would be lost. */
  canAdd: boolean
}

function saveToFile(rosters: Roster[]) {
  const now = new Date()
  saveTextFile(backupFileName(now), backupText(rosters, now))
}

export function Home({ rosters, onNew, onOpen, onDuplicate, onDelete, onAdd, canAdd }: Props) {
  const [lang] = useLang()
  const loadFromFile = <LoadFromFile rosters={rosters} disabled={!canAdd} onAdd={onAdd} />
  return (
    <div className="home">
      <div className="home-head">
        <div>
          <h2>{t('yourLists', lang)}</h2>
          <p className="muted">{t('homeBlurb', lang)}</p>
        </div>
        <button className="btn btn-primary" onClick={onNew}>
          {t('newList', lang)}
        </button>
      </div>

      {rosters.length === 0 ? (
        <div className="empty-state">
          <p className="empty-rune">⚔</p>
          <p>{t('noLists', lang)}</p>
          <div className="file-row">
            <button className="btn btn-primary" onClick={onNew}>
              {t('musterFirst', lang)}
            </button>
            {loadFromFile}
          </div>
        </div>
      ) : (
        <>
          <ul className="roster-list">
            {rosters.map((r) => (
              <li key={r.id} className="roster-card">
                <button className="roster-card-main" onClick={() => onOpen(r.id)}>
                  <span className="roster-card-name">{r.name}</span>
                  <span className="roster-card-meta">{rosterMeta(r, lang)}</span>
                </button>
                <button
                  className="btn btn-ghost"
                  title={t('duplicateList', lang)}
                  onClick={() => onDuplicate(r.id, `${t('copyOf', lang)} ${r.name}`)}
                >
                  {t('duplicate', lang)}
                </button>
                <button
                  className="btn btn-ghost btn-danger"
                  title={t('deleteList', lang)}
                  onClick={() => {
                    if (confirm(`${t('confirmDelete', lang)} "${r.name}"?`)) onDelete(r.id)
                  }}
                >
                  {t('delete', lang)}
                </button>
              </li>
            ))}
          </ul>
          <div className="file-row">
            {canSaveFiles() && (
              <button className="btn" onClick={() => saveToFile(rosters)}>
                {t('saveToFile', lang)}
              </button>
            )}
            {loadFromFile}
          </div>
        </>
      )}

      <section className="donate-card">
        <h3 className="donate-title">{t('supportTitle', lang)}</h3>
        <p className="muted donate-blurb">{t('supportBlurb', lang)}</p>
        <div className="donate-links">
          <a className="btn btn-primary" href={BUY_ME_A_COFFEE_URL} target="_blank" rel="noopener noreferrer">
            {t('donateCoffee', lang)}
          </a>
        </div>
      </section>
    </div>
  )
}
