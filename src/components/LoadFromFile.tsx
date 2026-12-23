import { useRef, useState } from 'react'
import type { Roster } from '../data/types'
import { planRestore, readBackup } from '../state/backup'
import { genId } from '../state/rosterOps'
import { RestoreDialog, type RestoreResult } from './RestoreDialog'
import { useLang, t, type Lang } from '../i18n/lang'

/** Browsers keep about this much per site, so nothing larger could be saved anyway. */
const MAX_BYTES = 5 * 1024 * 1024

async function readFile(file: File, rosters: Roster[], lang: Lang): Promise<RestoreResult> {
  if (file.size > MAX_BYTES) return { problem: 'bigBackup' }
  try {
    const backup = readBackup(await file.text())
    if ('problem' in backup) return backup
    const items = planRestore(rosters, backup.rosters, {
      copyName: (name) => `${name} ${t('fromFile', lang)}`,
      newId: () => genId('roster'),
    })
    return { items, savedAt: backup.savedAt, damaged: backup.damaged }
  } catch (err) {
    console.error('Failed to read the backup file', err)
    return { problem: 'unopenedBackup' }
  }
}

interface Props {
  /** The lists here now, which the file is compared with. */
  rosters: Roster[]
  disabled: boolean
  onAdd: (rosters: Roster[]) => void
}

/** The button that loads a backup file, with its file picker and its popup. */
export function LoadFromFile({ rosters, disabled, onAdd }: Props) {
  const [lang] = useLang()
  const picker = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<RestoreResult | null>(null)

  const choose = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    if (!file) return
    setResult(await readFile(file, rosters, lang))
    // Without this, choosing the same file again would not count as a change.
    input.value = ''
  }

  return (
    <>
      <button className="btn" disabled={disabled} onClick={() => picker.current?.click()}>
        {t('loadFromFile', lang)}
      </button>
      {/* No `accept`: phones often report the wrong type and would grey the file out. */}
      <input ref={picker} type="file" hidden onChange={(e) => void choose(e.currentTarget)} />
      {result && (
        <RestoreDialog
          result={result}
          onClose={() => setResult(null)}
          onAdd={(added) => {
            setResult(null)
            onAdd(added)
          }}
        />
      )}
    </>
  )
}
