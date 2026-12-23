import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

/**
 * The phone's Back button in the Android app: the previous screen (`useView` keeps
 * them in the history), and from the first one, out of the app. The package goes
 * back by itself but never leaves. A browser has its own Back button.
 */
export function handleAndroidBack(): void {
  if (Capacitor.getPlatform() !== 'android') return
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) history.back()
    else void App.exitApp()
  })
}
