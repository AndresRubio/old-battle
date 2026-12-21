import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLang, t } from '../i18n/lang'

interface Props {
  title: string
  /** Small uppercase label above the title (e.g. "Rule", "Magic Item"). */
  kicker?: string
  /** Extra class on the panel, for a dialog with its own width. */
  className?: string
  onClose: () => void
  children: ReactNode
}

/** Tab past either end of the popup comes round to the other. */
function keepFocusInside(e: KeyboardEvent, panel: HTMLElement) {
  const stops = panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, textarea, a[href]')
  const first = stops[0]
  const last = stops[stops.length - 1]
  const at = document.activeElement
  const outside = !panel.contains(at) || at === panel
  if (e.shiftKey ? outside || at === first : !panel.contains(at) || at === last) {
    e.preventDefault()
    ;(e.shiftKey ? last : first)?.focus()
  }
}

/**
 * The one popup frame: backdrop, title and close button. Escape, the ✕ and a
 * click on the backdrop all close it. Focus moves inside on opening (to the
 * first field, if any), stays there, and goes back to the control that opened it
 * on closing.
 */
export function Modal({ title, kicker, className = '', onClose, children }: Props) {
  const [lang] = useLang()
  const panel = useRef<HTMLDivElement>(null)
  const [opener] = useState(() => document.activeElement as HTMLElement | null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panel.current) keepFocusInside(e, panel.current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const field = panel.current?.querySelector<HTMLElement>('input')
    ;(field ?? panel.current)?.focus()
    return () => {
      if (opener?.isConnected) opener.focus()
    }
  }, [opener])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={panel}
        className={`modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            {kicker && <span className="rule-kicker">{kicker}</span>}
            <h3>{title}</h3>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('close', lang)}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
