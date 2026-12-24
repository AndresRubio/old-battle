import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readFileSync } from 'node:fs'
import { Capacitor } from '@capacitor/core'
import App from '../App'
import type { Roster } from '../data/types'
import { getArmy } from '../data/armies'
import { setLang } from '../i18n/lang'
import { backupText } from '../state/backup'
import { addEntry, createRoster } from '../state/rosterOps'
import { saveTextFile } from '../state/saveFile'
import { loadRosters, saveRosters } from '../state/storage'

vi.mock('../state/saveFile', async (original) => ({ ...(await original<object>()), saveTextFile: vi.fn() }))

const KEY = 'whfb5e.rosters.v1'
const empire = getArmy('empire')!
const unit = (id: string) => empire.units.find((u) => u.id === id)!
const list = (id: string, name: string, limit = 2000): Roster => addEntry(createRoster('empire', name, limit, id), unit('emp-halberdiers'), 'e1')

let container: HTMLDivElement
let root: Root

const buttons = () => Array.from(container.querySelectorAll('button'))
const button = (text: string) => buttons().find((b) => b.textContent!.includes(text))!
const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })))
const lists = () => Array.from(container.querySelectorAll('.roster-card-name')).map((e) => e.textContent)
const dialog = () => container.querySelector('[role="dialog"]')
/** The popup's groups: each heading with the names under it. */
const groups = () =>
  Array.from(container.querySelectorAll('.restore-group')).map((g) => [
    g.querySelector('h4')!.textContent,
    ...Array.from(g.querySelectorAll('.restore-name')).map((n) => n.textContent),
  ])

function mount(rosters: Roster[] = []) {
  if (rosters.length > 0) saveRosters(rosters)
  root = createRoot(container)
  act(() => root.render(<App />))
}

/** What the file picker does once the player chooses a file. jsdom cannot read files, so this one reads itself. */
async function choose(text: string | Error, size = 100) {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  const read = async () => {
    if (text instanceof Error) throw text
    return text
  }
  Object.defineProperty(input, 'files', { configurable: true, value: [{ size, text: read }] })
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const SAVED = new Date(2026, 11, 23, 12)

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  window.scrollTo = () => {}
  history.replaceState(null, '')
  container = document.createElement('div')
  document.body.appendChild(container)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.mocked(saveTextFile).mockClear()
  act(() => root.unmount())
  container.remove()
  localStorage.clear()
  setLang('en')
})

describe('saving all lists to a file', () => {
  it('hands over every list, in a file the app can load', () => {
    const mine = [list('a', 'One'), list('b', 'Two')]
    mount(mine)
    click(button('Save all to a file'))
    const [name, text] = vi.mocked(saveTextFile).mock.calls[0]
    expect(name).toMatch(/^old-battle-lists-\d{4}-\d\d-\d\d\.json$/)
    expect(JSON.parse(text).rosters).toEqual(mine)
  })

  it('is not offered without lists, nor in the Android app', () => {
    mount()
    expect(button('Save all to a file')).toBeUndefined()
    act(() => root.unmount())
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    mount([list('a', 'One')])
    expect(button('Save all to a file')).toBeUndefined()
    expect(button('Load from a file')).toBeDefined()
  })
})

describe('loading lists from a file', () => {
  it('opens the file picker', () => {
    mount()
    const picker = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    click(button('Load from a file'))
    expect(picker).toHaveBeenCalledTimes(1)
  })

  it('shows what will happen, changes nothing until confirmed, then adds and saves', async () => {
    mount([list('a', 'Empire'), list('b', 'Bretonnia')])
    const before = localStorage.getItem(KEY)
    await choose(backupText([list('n', 'Dwarfs'), list('b', 'Bretonnia'), list('a', 'Empire', 1500), list('m', 'Skaven')], SAVED))
    expect(dialog()!.textContent).toContain('Saved on 23 December 2026')
    expect(groups()).toEqual([
      ['New', 'Dwarfs', 'Skaven'],
      ['Already here, skipped', 'Bretonnia'],
      ['Different from yours, added as a copy', 'Empire (from file)'],
    ])
    expect(localStorage.getItem(KEY)).toBe(before)
    click(button('Add 3 lists'))
    expect(dialog()).toBeNull()
    expect(lists()).toEqual(['Empire', 'Bretonnia', 'Dwarfs', 'Empire (from file)', 'Skaven'])
    expect(loadRosters().rosters.map((r) => [r.name, r.pointsLimit])).toEqual([
      ['Empire', 2000], ['Bretonnia', 2000], ['Dwarfs', 2000], ['Empire (from file)', 1500], ['Skaven', 2000],
    ])
  })

  it('adds nothing when cancelled', async () => {
    mount([list('a', 'Empire')])
    await choose(backupText([list('n', 'Dwarfs')], SAVED))
    expect(button('Add 1 list').textContent).toBe('Add 1 list')
    click(button('Cancel'))
    expect(dialog()).toBeNull()
    expect(lists()).toEqual(['Empire'])
  })

  it('brings every list back on a device that has none', async () => {
    const saved = [list('a', 'Empire'), list('b', 'Bretonnia')]
    mount()
    await choose(backupText(saved, SAVED))
    click(button('Add 2 lists'))
    expect(loadRosters().rosters).toEqual(saved)
  })

  it('keeps the warning on screen when the loaded lists could not be saved', async () => {
    const style = document.createElement('style')
    style.textContent = readFileSync('src/styles/index.css', 'utf8')
    document.head.append(style)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mount([list('a', 'Empire')])
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    await choose(backupText([list('n', 'Dwarfs')], SAVED))
    click(button('Add 1 list'))
    const warning = container.querySelector('[role="alert"]')!
    expect(warning.textContent).toContain('Could not save your lists')
    // The load button is below the lists, so a warning that scrolls away is never seen.
    const { position, top } = getComputedStyle(warning)
    style.remove()
    expect({ position, top }).toEqual({ position: 'sticky', top: '0px' })
  })

  it('leaves the keyboard on the load button, also when the first lists arrive', async () => {
    mount()
    button('Load from a file').focus()
    await choose(backupText([list('n', 'Dwarfs')], SAVED))
    click(button('Add 1 list'))
    expect(lists()).toEqual(['Dwarfs'])
    expect(document.activeElement).toBe(button('Load from a file'))
  })

  it('has nothing to add the second time', async () => {
    mount([list('a', 'Empire')])
    await choose(backupText([list('a', 'Empire')], SAVED))
    expect(dialog()!.textContent).toContain('You already have every list in this file.')
    expect(button('Add')).toBeUndefined()
    click(button('Close'))
    expect(dialog()).toBeNull()
  })

  it.each([
    ['another file', 'hello', 100, 'not an Old Battle backup'],
    ['a newer file', '{"app":"old-battle","version":2}', 100, 'newer version of Old Battle'],
    ['a file without lists', backupText([], SAVED), 100, 'no lists in this file'],
    ['a file damaged all through', '{"app":"old-battle","version":1,"rosters":[null]}', 100, 'damaged'],
    ['a file over 5 MB', backupText([list('n', 'Dwarfs')], SAVED), 5 * 1024 * 1024 + 1, 'too big'],
  ])('explains why it cannot load %s', async (_what, text, size, message) => {
    mount([list('a', 'Empire')])
    await choose(text, size)
    expect(dialog()!.textContent).toContain(message)
    click(button('Close'))
    expect(lists()).toEqual(['Empire'])
  })

  it('says so when the file cannot be opened', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mount()
    await choose(new Error('gone'))
    expect(dialog()!.textContent).toContain('could not be opened')
  })

  it('offers what is readable of a damaged file, and says part is missing', async () => {
    mount()
    const text = backupText([list('n', 'Dwarfs'), null as unknown as Roster], SAVED)
    await choose(text)
    expect(dialog()!.textContent).toContain('Part of this file is damaged')
    click(button('Add 1 list'))
    expect(lists()).toEqual(['Dwarfs'])
  })

  it('does not claim you have every list of a damaged file', async () => {
    mount([list('a', 'Empire')])
    await choose(backupText([list('a', 'Empire'), null as unknown as Roster], SAVED))
    expect(dialog()!.textContent).toContain('You already have every list that could be read.')
    expect(dialog()!.textContent).not.toContain('every list in this file')
  })

  it('opens a list whose units make no sense without crashing', async () => {
    const odd = { size: -5, optionIds: [null, {}], magicItemIds: [7], mountId: {}, loreId: 3 }
    const broken = { ...list('n', 'Odd'), entries: [{ ...list('n', 'Odd').entries[0], ...odd }, { id: 'e2', unitId: 'nobody', size: 1, optionIds: [], magicItemIds: [] }] }
    mount()
    await choose(backupText([broken as unknown as Roster, { ...list('m', 'Unknown army'), armyId: 'nowhere' }], SAVED))
    click(button('Add 2 lists'))
    expect(lists()).toEqual(['Odd', 'Unknown army'])
    click(button('Odd'))
    expect(container.querySelectorAll('.entry')).toHaveLength(2)
  })

  it('speaks Spanish, and names the copy in Spanish', async () => {
    setLang('es')
    mount([list('a', 'Imperio')])
    expect(button('Guardar todo en un archivo')).toBeDefined()
    expect(button('Cargar desde un archivo')).toBeDefined()
    await choose(backupText([list('a', 'Imperio', 1500)], SAVED))
    expect(dialog()!.textContent).toContain('Guardado el 23 de diciembre de 2026')
    expect(groups()).toEqual([['Distintas de las tuyas, se añaden como copia', 'Imperio (del archivo)']])
    expect(button('Añadir 1 lista')).toBeDefined()
  })

  it('is off while the app is not saving, since the lists would be lost', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    mount()
    expect(button('Load from a file').disabled).toBe(true)
  })

  it('is off while saves are held for damaged lists', () => {
    saveRosters([list('a', 'Empire')])
    localStorage.setItem(KEY, localStorage.getItem(KEY)!.replace(/"size":\d+/, '"size":"x"'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    mount()
    expect(button('Load from a file').disabled).toBe(true)
  })
})
