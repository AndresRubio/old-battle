import { useEffect } from 'react'
import { useRosters } from './state/useRosters'
import { useView } from './state/useView'
import { Home } from './components/Home'
import { NewList } from './components/NewList'
import { Editor } from './components/Editor'
import { useLang, t } from './i18n/lang'

export default function App() {
  const { view, open, goHome } = useView()
  const store = useRosters()
  const [lang, setLang] = useLang()

  // Screen readers and the browser's translator read the page in this language.
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  return (
    <div className="app-shell">
      <header className="app-header">
        <button className="brand" onClick={goHome}>
          <span className="brand-mark">⚔</span>
          <span className="brand-text">
            <span className="brand-title">{t('appTitle', lang)}</span>
            <span className="brand-sub">{t('appSub', lang)}</span>
          </span>
        </button>

        <div className="lang-toggle" role="group" aria-label="Language / Idioma">
          <button
            className={`lang-opt ${lang === 'en' ? 'lang-opt-active' : ''}`}
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
          >
            EN
          </button>
          <button
            className={`lang-opt ${lang === 'es' ? 'lang-opt-active' : ''}`}
            onClick={() => setLang('es')}
            aria-pressed={lang === 'es'}
          >
            ES
          </button>
        </div>
      </header>

      {store.saveFailed && (
        <div className="save-warning save-failed" role="alert">
          {t('saveFailed', lang)}
        </div>
      )}

      {store.unreadable && (
        <div className="save-warning" role="alert">
          {t('listsUnreadable', lang)}{' '}
          <button className="btn" onClick={() => window.location.reload()}>
            {t('reload', lang)}
          </button>
        </div>
      )}

      {store.damaged && (
        <div className="save-warning" role="alert">
          {t(store.savingHeld ? 'savingHeld' : 'listsDamaged', lang)}{' '}
          {store.savingHeld && (
            <button className="btn" onClick={store.discardDamaged}>
              {t('discardDamaged', lang)}
            </button>
          )}
        </div>
      )}

      <main className="app-main">
        {view.name === 'home' && (
          <Home
            rosters={store.rosters}
            onNew={() => open({ name: 'new' })}
            onOpen={(id) => open({ name: 'editor', rosterId: id })}
            onDuplicate={store.duplicate}
            onDelete={store.remove}
            onAdd={store.add}
            canAdd={!store.unreadable && !store.savingHeld}
          />
        )}
        {view.name === 'new' && (
          <NewList
            onCancel={goHome}
            onCreate={(roster) => {
              store.save(roster)
              open({ name: 'editor', rosterId: roster.id })
            }}
          />
        )}
        {view.name === 'editor' && (
          <Editor
            key={view.rosterId}
            rosterId={view.rosterId}
            store={store}
            onBack={goHome}
          />
        )}
      </main>

      <footer className="app-footer">{t('footer', lang)}</footer>
    </div>
  )
}
