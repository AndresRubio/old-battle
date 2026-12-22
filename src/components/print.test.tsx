import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readFileSync } from 'node:fs'
import App from '../App'
import { getArmy } from '../data/armies'
import { addEntry, createRoster } from '../state/rosterOps'
import { saveRosters } from '../state/storage'

// jsdom has no print mode, so the @media print rules are applied as ordinary ones.
// They once left the page blank: this checks what would reach the paper.
const css = readFileSync('src/styles/index.css', 'utf8')
const start = css.indexOf('@media print {')
const printCss = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start))

let container: HTMLDivElement
let style: HTMLStyleElement
let root: Root

const click = (text: string) => {
  const button = [...container.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
}

/** Whether the element and everything around it is displayed. */
const onPaper = (selector: string): boolean => {
  let el = container.querySelector(selector)
  if (!el) return false
  for (; el; el = el.parentElement) if (getComputedStyle(el).display === 'none') return false
  return true
}

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  window.scrollTo = () => {}
  history.replaceState(null, '')
  const halberdiers = getArmy('empire')!.units.find((u) => u.id === 'emp-halberdiers')!
  saveRosters([addEntry(createRoster('empire', 'My list', 2000, 'r1'), halberdiers, 'e1')])
  style = document.createElement('style')
  // The export text is hidden on screen; the print rules have to bring it back.
  style.textContent = `.export-print { display: none; }\n${printCss}`
  document.head.append(style)
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() => root.render(<App />))
  click('My list')
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  style.remove()
  localStorage.clear()
})

describe('printing', () => {
  it('puts the units on paper, without the controls', () => {
    expect(onPaper('.entry-name')).toBe(true)
    for (const s of ['.app-header', '.editor-top', '.editor-aside', '.add-unit-btn', '.status-bar', '.entry-actions']) {
      expect(container.querySelector(s), s).not.toBeNull()
      expect(onPaper(s), s).toBe(false)
    }
  })

  it('puts only the export text on paper while the export is open', () => {
    click('Export')
    expect(onPaper('.export-print')).toBe(true)
    expect(container.querySelector('.export-print')!.textContent).toContain('Halberdiers')
    expect(onPaper('.entry-name')).toBe(false)
    expect(onPaper('.export-text')).toBe(false)
  })
})
