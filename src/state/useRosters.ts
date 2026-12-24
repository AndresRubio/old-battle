import { useCallback, useEffect, useState } from 'react'
import type { Roster } from '../data/types'
import { genId } from './rosterOps'
import { deleteRoster, duplicateRoster, loadRosters, saveRosters, updateRoster, upsertRoster } from './storage'

/** Manages the collection of saved rosters, persisted to localStorage. */
export function useRosters() {
  const [loaded] = useState(loadRosters)
  const [rosters, setRosters] = useState<Roster[]>(loaded.rosters)
  const [saveFailed, setSaveFailed] = useState(false)
  // With no copy of a damaged original, saving would destroy it: wait for the user's word.
  const [savingHeld, setSavingHeld] = useState(loaded.damaged && !loaded.copied)

  useEffect(() => {
    if (loaded.unreadable || savingHeld) return
    // Loading damaged lists must not overwrite the original by itself: only an edit does.
    if (loaded.copied && rosters === loaded.rosters) return
    setSaveFailed(!saveRosters(rosters))
  }, [rosters, loaded, savingHeld])

  /** Save from now on, giving up the damaged part of the original. */
  const discardDamaged = useCallback(() => setSavingHeld(false), [])

  const save = useCallback((roster: Roster) => {
    setRosters((prev) => upsertRoster(prev, roster))
  }, [])

  /** Put several new lists after the ones here. Their ids must be new. */
  const add = useCallback((added: Roster[]) => {
    setRosters((prev) => [...prev, ...added])
  }, [])

  // Functional edit of one roster: `fn` always receives the latest stored
  // version, so several edits in one tick compose instead of clobbering.
  const update = useCallback((id: string, fn: (prev: Roster) => Roster) => {
    setRosters((prev) => updateRoster(prev, id, fn))
  }, [])

  const duplicate = useCallback((id: string, name: string) => {
    const copyId = genId('roster')
    setRosters((prev) => duplicateRoster(prev, id, name, copyId))
  }, [])

  const remove = useCallback((id: string) => {
    setRosters((prev) => deleteRoster(prev, id))
  }, [])

  const get = useCallback((id: string) => rosters.find((r) => r.id === id), [rosters])

  return { rosters, save, add, update, duplicate, remove, get, saveFailed, unreadable: loaded.unreadable, damaged: loaded.damaged, savingHeld, discardDamaged }
}
