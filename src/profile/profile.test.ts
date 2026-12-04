import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { loadCalibration, profileStore, saveCalibration } from './profile.ts'

/** The calibration functions the rest of the app already calls, now going through the store. */
const CALIBRATION = {
  pointer: { yawLeft: -12, yawRight: 12, pitchTop: -9, pitchBottom: 9 },
  neutralYaw: 1,
  neutralPitch: -1,
  naturalBlinkDurationMs: 210,
  longBlinkThresholdMs: 420,
  openEyeBaseline: 0.05,
  blinkClosedThreshold: 0.52,
}

describe('loadCalibration and saveCalibration', () => {
  it('returns null when nothing is saved', async () => {
    await expect(loadCalibration()).resolves.toBeNull()
  })

  it('saves to the profile and resolves once it is written', async () => {
    await saveCalibration(CALIBRATION)
    expect(profileStore.get().calibration).toEqual(CALIBRATION)
    await expect(loadCalibration()).resolves.toEqual(CALIBRATION)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('planchette')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const stored = await new Promise<unknown>((resolve) => {
      const get = db.transaction('profile').objectStore('profile').get('speaker')
      get.onsuccess = () => resolve(get.result)
    })
    db.close()
    expect(stored).toMatchObject({ version: 2, calibration: CALIBRATION })
  })

  it('keeps a settings change made at the same time as the calibration save', async () => {
    profileStore.update((p) => ({ settings: { ...p.settings, debug: true } }))
    await saveCalibration({ ...CALIBRATION, neutralYaw: 7 })
    expect(profileStore.get().settings.debug).toBe(true)
    expect(profileStore.get().calibration?.neutralYaw).toBe(7)
  })
})
