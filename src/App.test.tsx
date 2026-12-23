import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from './App'
import { setLang } from './i18n/lang'
import { addEntry, createRoster, setGeneral } from './state/rosterOps'
import { loadRosters, saveRosters } from './state/storage'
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
  vi.restoreAllMocks()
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

describe('Home', () => {
  const lists = () => Array.from(container.querySelectorAll('.roster-card-name')).map((e) => e.textContent)

  it('duplicates a list, below the original, and saves it', () => {
    mount()
    click(button('Duplicate'))
    expect(lists()).toEqual(['My list', 'Copy of My list'])
    expect(loadRosters().rosters.map((r) => r.name)).toEqual(['My list', 'Copy of My list'])
  })

  it('names the copy in Spanish when the app is in Spanish', () => {
    setLang('es')
    mount()
    click(button('Duplicar'))
    expect(lists()).toEqual(['My list', 'Copia de My list'])
  })

  it('leaves the original alone when the copy is edited', () => {
    mount()
    click(button('Duplicate'))
    click(button('Copy of My list'))
    click(container.querySelector('[aria-label="Remove"]')!)
    expect(loadRosters().rosters.map((r) => r.entries.length)).toEqual([2, 1])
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

describe('saved-list warnings', () => {
  const KEY = 'whfb5e.rosters.v1'
  const alerts = () => Array.from(container.querySelectorAll('[role="alert"]')).map((e) => e.textContent)
  const remove = () => {
    click(button('My list'))
    click(container.querySelector('[aria-label="Remove"]')!)
  }
  const damage = () => {
    const raw = localStorage.getItem(KEY)!.replace('"size":1', '"size":"x"')
    localStorage.setItem(KEY, raw)
    return raw
  }

  it('shows none when all is well', () => {
    mount()
    expect(alerts()).toEqual([])
  })

  it('says part of a list was damaged, and offers no choice when a copy was kept', () => {
    damage()
    mount()
    expect(alerts()).toHaveLength(1)
    expect(alerts()[0]).toContain('Everything readable was kept')
    expect(button('Save without the damaged part')).toBeUndefined()
  })

  it('with no room for a copy, saves nothing until the user presses the button', () => {
    const raw = damage()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k !== KEY) throw new DOMException('quota', 'QuotaExceededError')
      write.call(this, k, v)
    })
    mount()
    expect(alerts()[0]).toContain('Your changes are not being saved')
    remove()
    expect(localStorage.getItem(KEY)).toBe(raw)
    click(button('Save without the damaged part'))
    expect(localStorage.getItem(KEY)).not.toBe(raw)
    expect(button('Save without the damaged part')).toBeUndefined()
  })

  it('says the lists could not be read, and offers to reload', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    mount()
    expect(alerts()).toHaveLength(1)
    expect(alerts()[0]).toContain('did not let the app read your saved lists')
    // jsdom cannot navigate: it reports the attempt as an error.
    errors.mockClear()
    click(button('Reload'))
    expect(errors.mock.calls.flat().map(String).join()).toContain('navigation')
  })
})
