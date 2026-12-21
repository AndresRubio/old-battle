import { useCallback, useEffect, useState } from 'react'

export type View = { name: 'home' } | { name: 'new' } | { name: 'editor'; rosterId: string }

const HOME: View = { name: 'home' }

/** The view kept in a history entry; anything else (a first visit) is the home screen. */
function viewOf(state: unknown): View {
  const view = (state as { view?: View } | null)?.view
  if (view?.name === 'new') return view
  if (view?.name === 'editor' && typeof view.rosterId === 'string') return view
  return HOME
}

/**
 * The screen being shown, kept in the browser history: the browser's Back
 * button returns to the lists, and a reload stays on the open list. There is never more than one screen above home, so opening from
 * another screen replaces it.
 */
export function useView() {
  const [view, setView] = useState<View>(() => viewOf(history.state))

  useEffect(() => {
    const onPop = (e: PopStateEvent) => setView(viewOf(e.state))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const open = useCallback((next: View) => {
    if (viewOf(history.state).name === 'home') history.pushState({ view: next }, '')
    else history.replaceState({ view: next }, '')
    setView(next)
    window.scrollTo(0, 0)
  }, [])

  const goHome = useCallback(() => {
    if (viewOf(history.state).name !== 'home') history.back()
  }, [])

  return { view, open, goHome }
}
