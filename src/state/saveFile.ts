import { Capacitor } from '@capacitor/core'

/**
 * The Android app runs in a web view that ignores downloads, so saving a file
 * there needs a plugin (the share sheet) that the app does not have yet.
 */
export function canSaveFiles(): boolean {
  return !Capacitor.isNativePlatform()
}

/** Hand the player a text file through the browser's own download. */
export function saveTextFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // The download may start after this returns, so the file must outlive the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
