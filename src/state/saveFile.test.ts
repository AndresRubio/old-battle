import { afterEach, describe, expect, it, vi } from 'vitest'
import { Capacitor } from '@capacitor/core'
import { canSaveFiles, saveTextFile } from './saveFile'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('saving a file', () => {
  it('is offered in a browser, and left out of the Android app', () => {
    expect(canSaveFiles()).toBe(true)
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    expect(canSaveFiles()).toBe(false)
  })

  it('downloads the text under the given name, then lets go of it', async () => {
    vi.useFakeTimers()
    const blobs: Blob[] = []
    const revoked: string[] = []
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: (b: Blob) => `blob:${blobs.push(b)}`,
      revokeObjectURL: (u: string) => revoked.push(u),
    }))
    const clicked: [string, string][] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push([this.href, this.download])
    })
    saveTextFile('lists.json', '{"a":1}')
    expect(clicked).toEqual([['blob:1', 'lists.json']])
    expect(blobs[0].type).toBe('application/json')
    expect(blobs[0].size).toBe(7)
    expect(document.querySelector('a[download]')).toBeNull()
    expect(revoked).toEqual([])
    vi.runAllTimers()
    expect(revoked).toEqual(['blob:1'])
  })
})
