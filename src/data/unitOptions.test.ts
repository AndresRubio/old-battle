import { describe, it, expect } from 'vitest'
import {
  STANDARD_BEARER_ID,
  MUSICIAN_ID,
  isWizardLevelId,
  wizardLevelOf,
  WIZARD_LEVELS,
  COMMAND_OPTIONS,
  commandOptions,
} from './unitOptions'

describe('option-identity conventions', () => {
  it('recognises wizard-level option ids and extracts the level', () => {
    for (const o of WIZARD_LEVELS) {
      expect(isWizardLevelId(o.id)).toBe(true)
    }
    expect(wizardLevelOf('wizard-l2')).toBe(2)
    expect(wizardLevelOf('wizard-l4')).toBe(4)
  })

  it('does not match unrelated option ids', () => {
    for (const id of [STANDARD_BEARER_ID, MUSICIAN_ID, 'bsb', 'shield', 'wizard']) {
      expect(isWizardLevelId(id)).toBe(false)
      expect(wizardLevelOf(id)).toBeUndefined()
    }
  })

  it('command options are declared with the owned ids', () => {
    expect(COMMAND_OPTIONS.map((o) => o.id)).toEqual([STANDARD_BEARER_ID, MUSICIAN_ID])
  })

  // Their price moves with the unit's kit, so it can only come from
  // `unitOptionCost`; a fixed pointsPerModel would silently undercharge.
  it('command options carry no fixed price, only the ×2 model-cost rule', () => {
    for (const o of COMMAND_OPTIONS) {
      expect(o.pointsPerModel).toBe(0)
      expect(o.timesModelCost).toBe(2)
      expect(o.flat).toBe(true)
    }
  })
})

describe("commandOptions: a unit's own command-group pricing", () => {
  const byId = (opts: ReturnType<typeof commandOptions>) => opts.map((o) => o.id)

  it('without a pricing, is the default double-a-model command group', () => {
    expect(commandOptions(undefined)).toBe(COMMAND_OPTIONS)
  })

  it('a model-cost multiple keeps the ids and prices off the equipped model', () => {
    const opts = commandOptions({ timesModelCost: 1 })
    expect(byId(opts)).toEqual([STANDARD_BEARER_ID, MUSICIAN_ID])
    for (const o of opts) expect(o).toMatchObject({ pointsPerModel: 0, timesModelCost: 1, flat: true })
  })

  it('a printed price is a flat charge', () => {
    for (const o of commandOptions({ points: 110 })) {
      expect(o).toMatchObject({ pointsPerModel: 110, flat: true })
      expect(o.timesModelCost).toBeUndefined()
    }
  })

  it('a per-piece pricing prices each piece and leaves the other on the default', () => {
    const [standard, musician] = commandOptions({ standardBearer: { timesModelCost: 1 } })
    expect(standard).toMatchObject({ id: STANDARD_BEARER_ID, pointsPerModel: 0, timesModelCost: 1, flat: true })
    expect(musician).toBe(COMMAND_OPTIONS[1])
  })

  it('a printed price plus a mount adds the mount option once, when bought', () => {
    for (const o of commandOptions({ points: 70, plusOptionId: 'steed' })) {
      expect(o).toMatchObject({
        pointsPerModel: 0,
        flat: true,
        timesTrooperCost: { multiplier: 1, points: 70, withOptionId: 'steed' },
      })
    }
  })
})

// OLD-71: the generic +25 BSB option was never wired to a unit since the first
// commit. Each book prints its own BSB price (Ludwig's +50 is `bsbPoints`).
describe('no dead generic options', () => {
  it('exports no BSB_UPGRADE', async () => {
    const mod: Record<string, unknown> = await import('./unitOptions')
    expect(mod.BSB_UPGRADE).toBeUndefined()
  })
})
