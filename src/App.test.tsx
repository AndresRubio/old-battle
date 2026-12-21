import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from './App'
import { setLang } from './i18n/lang'
import { addEntry, createRoster, setGeneral } from './state/rosterOps'
import { saveRosters } from './state/storage'
import { getArmy } from './data/armies'

const empire = getArmy('empire')!
const unit = (id: string) => empire.units.find((u) => u.id === id)!

let container: HTMLDivElement
let root: Root

const button = (text: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent!.includes(text))!
const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })))
const names = () => Array.from(container.querySelectorAll('.entry-name')).map((e) => e.textContent)

function mount() {
  root = createRoot(container)
  act(() => root.render(<App />))
}

/** Go back in the browser history and let the popstate event arrive. */
const back = () =>
  act(async () => {
    const popped = new Promise((done) => window.addEventListener('popstate', done, { once: true }))
    history.back()
    await popped
  })

beforeEach(() => {
  window.scrollTo = () => {}
  history.replaceState(null, '')
  let r = createRoster('empire', 'My list', 2000, 'r1')
  r = setGeneral(addEntry(addEntry(r, unit('emp-general'), 'e1'), unit('emp-halberdiers'), 'e2'), 'e1')
  saveRosters([r])
  container = document.createElement('div')
  document.body.appendChild(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  localStorage.clear()
  setLang('en')
})

describe('App navigation', () => {
  it('returns to the lists with the Back button', async () => {
    mount()
    click(button('My list'))
    expect(container.querySelector('.editor-layout')).not.toBeNull()
    await back()
    expect(container.querySelector('.roster-list')).not.toBeNull()
  })

  it('stays on the open list after a reload', () => {
    mount()
    click(button('My list'))
    act(() => root.unmount())
    mount()
    expect(names()).toHaveLength(2)
  })
})

describe('Editor', () => {
  it('brings a removed unit back with Undo', () => {
    mount()
    click(button('My list'))
    const before = names()
    click(container.querySelector('[aria-label="Remove"]')!)
    expect(names()).toHaveLength(1)
    click(button('Undo'))
    expect(names()).toEqual(before)
    expect(container.querySelector('.undo-toast')).toBeNull()
  })

  it('closes a popup with Escape', () => {
    mount()
    click(button('My list'))
    click(button('Add unit'))
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('gives the focus back to the button that opened a popup, and keeps Tab inside it', () => {
    mount()
    click(button('My list'))
    button('Add unit').focus()
    click(button('Add unit'))
    expect(document.activeElement!.className).toContain('add-search')
    const press = (init: KeyboardEventInit) => act(() => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init })))
    const dialog = container.querySelector('[role="dialog"]')!
    const stops = dialog.querySelectorAll<HTMLElement>('button, input')
    stops[stops.length - 1].focus()
    press({ key: 'Tab' })
    expect(document.activeElement).toBe(stops[0])
    press({ key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(stops[stops.length - 1])
    press({ key: 'Escape' })
    expect(document.activeElement).toBe(button('Add unit'))
  })

  it('leaves damaged stored text alone until the user edits something', () => {
    const raw = localStorage.getItem('whfb5e.rosters.v1')!.replace('"size":1', '"size":"x"')
    localStorage.setItem('whfb5e.rosters.v1', raw)
    mount()
    expect(localStorage.getItem('whfb5e.rosters.v1')).toBe(raw)
    click(button('My list'))
    click(container.querySelector('[aria-label="Remove"]')!)
    expect(localStorage.getItem('whfb5e.rosters.v1')).not.toBe(raw)
    expect(localStorage.getItem('whfb5e.rosters.v1.damaged')).toBe(raw)
  })

  it('finds units without their accents', () => {
    setLang('es')
    mount()
    click(button('My list'))
    click(button('Añadir unidad'))
    act(() => {
      const box = container.querySelector<HTMLInputElement>('.add-search')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'heroe')
      box.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(Array.from(container.querySelectorAll('.picker-unit-name')).some((e) => e.textContent!.includes('Héroe'))).toBe(true)
  })
})
