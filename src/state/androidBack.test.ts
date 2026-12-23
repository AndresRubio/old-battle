import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { handleAndroidBack } from './androidBack'

vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn(), exitApp: vi.fn() } }))

describe('the Android Back button', () => {
  beforeEach(() => vi.clearAllMocks())

  it('goes to the previous screen, and leaves the app from the first', () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android')
    const back = vi.spyOn(history, 'back').mockImplementation(() => {})
    handleAndroidBack()
    const [event, press] = vi.mocked(App.addListener).mock.calls[0] as unknown as [string, (e: { canGoBack: boolean }) => void]
    expect(event).toBe('backButton')
    press({ canGoBack: true })
    expect(back).toHaveBeenCalledTimes(1)
    expect(App.exitApp).not.toHaveBeenCalled()
    press({ canGoBack: false })
    expect(back).toHaveBeenCalledTimes(1)
    expect(App.exitApp).toHaveBeenCalledTimes(1)
  })

  it('is left alone in a browser', () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('web')
    handleAndroidBack()
    expect(App.addListener).not.toHaveBeenCalled()
  })
})
