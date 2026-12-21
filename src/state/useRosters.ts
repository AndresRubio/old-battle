import { useCallback, useEffect, useState } from 'react'
import type { Roster } from '../data/types'
import { deleteRoster, loadRosters, saveRosters, updateRoster, upsertRoster } from './storage'

/** Manages the collection of saved rosters, persisted to localStorage. */
export function useRosters() {
  const [loaded] = useState(loadRosters)
  const [rosters, setRosters] = useState<Roster[]>(loaded.rosters)
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    // Loading damaged lists must not overwrite the original by itself: only an edit does.
    if (loaded.damaged && rosters === loaded.rosters) return
    setSaveFailed(!saveRosters(rosters))
  }, [rosters, loaded])

  const save = useCallback((roster: Roster) => {
    setRosters((prev) => upsertRoster(prev, roster))
  }, [])

  // Functional edit of one roster: `fn` always receives the latest stored
  // version, so several edits in one tick compose instead of clobbering.
  const update = useCallback((id: string, fn: (prev: Roster) => Roster) => {
    setRosters((prev) => updateRoster(prev, id, fn))
  }, [])

  const remove = useCallback((id: string) => {
    setRosters((prev) => deleteRoster(prev, id))
  }, [])

  const get = useCallback((id: string) => rosters.find((r) => r.id === id), [rosters])

  return { rosters, save, update, remove, get, saveFailed, damaged: loaded.damaged }
}
