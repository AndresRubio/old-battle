import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react-dom/test-utils'
import { createRoot, type Root } from 'react-dom/client'
import type { Roster } from '../data/types'
import { useRosters } from './useRosters'

const KEY = 'whfb5e.rosters.v1'

function roster(id: string, over: Partial<Roster> = {}): Roster {
  return { id, name: `List ${id}`, armyId: 'empire', pointsLimit: 1000, entries: [], ...over }
}

// Render the hook inside a probe component (no testing-library dependency).
let store: ReturnType<typeof useRosters>
function Probe() {
  store = useRosters()
  return null
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
})

afterEach(() => {
  act(() => root?.unmount())
  container.remove()
  localStorage.clear()
  vi.restoreAllMocks()
})

function mount() {
  root = createRoot(container)
  act(() => root.render(<Probe />))
}

describe('useRosters', () => {
  it('loads stored rosters on mount', () => {
    localStorage.setItem(KEY, JSON.stringify([roster('a')]))
    mount()
    expect(store.rosters.map((r) => r.id)).toEqual(['a'])
    expect(store.saveFailed).toBe(false)
  })

  it('update(id, fn) edits the stored roster and persists to localStorage', () => {
    localStorage.setItem(KEY, JSON.stringify([roster('a')]))
    mount()
    act(() => store.update('a', (prev) => ({ ...prev, name: 'Renamed' })))
    expect(store.get('a')?.name).toBe('Renamed')
    expect(JSON.parse(localStorage.getItem(KEY)!)[0].name).toBe('Renamed')
  })

  it('add(rosters) puts several lists at the end and persists them', () => {
    localStorage.setItem(KEY, JSON.stringify([roster('a')]))
    mount()
    act(() => store.add([roster('c'), roster('b')]))
    expect(store.rosters.map((r) => r.id)).toEqual(['a', 'c', 'b'])
    expect(JSON.parse(localStorage.getItem(KEY)!).map((r: Roster) => r.id)).toEqual(['a', 'c', 'b'])
  })

  it('two updates dispatched in the same act tick compose', () => {
    localStorage.setItem(KEY, JSON.stringify([roster('a')]))
    mount()
    act(() => {
      store.update('a', (prev) => ({ ...prev, pointsLimit: prev.pointsLimit + 500 }))
      store.update('a', (prev) => ({ ...prev, pointsLimit: prev.pointsLimit + 500 }))
    })
    expect(store.get('a')?.pointsLimit).toBe(2000)
  })

  it('update with an unknown id is a no-op', () => {
    localStorage.setItem(KEY, JSON.stringify([roster('a')]))
    mount()
    const before = store.rosters
    act(() => store.update('missing', (prev) => ({ ...prev, name: 'nope' })))
    expect(store.rosters).toBe(before)
  })

  it('sets saveFailed when persisting throws (quota), clears it when saving recovers', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    mount()
    setItem.mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    act(() => store.save(roster('a')))
    expect(store.saveFailed).toBe(true)
    setItem.mockRestore()
    act(() => store.save(roster('b')))
    expect(store.saveFailed).toBe(false)
  })

  describe('when a damaged list cannot be copied aside', () => {
    const damaged = JSON.stringify([roster('a'), null])

    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      localStorage.setItem(KEY, damaged)
      const write = Storage.prototype.setItem
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
        if (k !== KEY) throw new DOMException('quota', 'QuotaExceededError')
        write.call(this, k, v)
      })
    })

    it('an edit leaves the original text alone', () => {
      mount()
      act(() => store.update('a', (prev) => ({ ...prev, name: 'Renamed' })))
      expect(store.get('a')?.name).toBe('Renamed')
      expect(localStorage.getItem(KEY)).toBe(damaged)
      expect(store.savingHeld).toBe(true)
    })

    it('saves once the user gives up the damaged part', () => {
      mount()
      act(() => store.update('a', (prev) => ({ ...prev, name: 'Renamed' })))
      act(() => store.discardDamaged())
      expect(store.savingHeld).toBe(false)
      expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([roster('a', { name: 'Renamed' })])
    })
  })

  const deny = () => {
    throw new DOMException('denied', 'SecurityError')
  }
  it.each([
    ['getItem', () => vi.spyOn(Storage.prototype, 'getItem').mockImplementation(deny)],
    ['localStorage itself', () => vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(deny)],
  ])('never saves over lists it could not read (%s refused), even once access is back', (_what, refuse) => {
    const stored = JSON.stringify([roster('a')])
    localStorage.setItem(KEY, stored)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const refusal = refuse()
    mount()
    refusal.mockRestore()
    act(() => store.save(roster('b')))
    expect(store.unreadable).toBe(true)
    expect(store.saveFailed).toBe(false)
    expect(localStorage.getItem(KEY)).toBe(stored)
  })

  it('keeps the original after loading, and the copy after an edit', () => {
    const damaged = JSON.stringify([roster('a'), null])
    localStorage.setItem(KEY, damaged)
    mount()
    expect(localStorage.getItem(KEY)).toBe(damaged)
    act(() => store.update('a', (prev) => ({ ...prev, name: 'Renamed' })))
    expect(localStorage.getItem(`${KEY}.damaged`)).toBe(damaged)
    expect(JSON.parse(localStorage.getItem(KEY)!)[0].name).toBe('Renamed')
  })
})
