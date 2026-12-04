import { describe, it, expect } from 'vitest'
import { createEmergencyDetector, EMERGENCY_HOLD_MS, LOOK_UP_Y, type EmergencyInput } from './emergency.ts'

function input(overrides: Partial<EmergencyInput> = {}): EmergencyInput {
  return {
    faceLost: false,
    projectedY: 0.5,
    blinkLeft: 0.05,
    blinkRight: 0.05,
    blinkClosedThreshold: 0.5,
    timestampMs: 0,
    ...overrides,
  }
}

function hold(
  d: ReturnType<typeof createEmergencyDetector>,
  fromMs: number,
  toMs: number,
  overrides: Partial<EmergencyInput>,
): number {
  let fired = 0
  for (let t = fromMs; t <= toMs; t += 33) {
    if (d.onFrame(input({ ...overrides, timestampMs: t })).fired) fired += 1
  }
  return fired
}

describe('emergency detector, look up', () => {
  it('fires once after looking up for the full hold', () => {
    const d = createEmergencyDetector('lookUp')
    expect(hold(d, 0, EMERGENCY_HOLD_MS.lookUp + 600, { projectedY: -0.3 })).toBe(1)
  })

  it('does not fire for a short look up', () => {
    const d = createEmergencyDetector('lookUp')
    expect(hold(d, 0, EMERGENCY_HOLD_MS.lookUp - 300, { projectedY: -0.3 })).toBe(0)
  })

  it('does not fire when closing the eyes (falling asleep)', () => {
    const d = createEmergencyDetector('lookUp')
    expect(hold(d, 0, 10_000, { blinkLeft: 1, blinkRight: 1 })).toBe(0)
  })

  it('re-arms only after the gesture is released', () => {
    const d = createEmergencyDetector('lookUp')
    hold(d, 0, 2500, { projectedY: -0.3 })
    expect(hold(d, 2533, 6000, { projectedY: -0.3 })).toBe(0)
    hold(d, 6033, 6100, { projectedY: 0.5 })
    expect(hold(d, 6133, 9000, { projectedY: -0.3 })).toBe(1)
  })

  it('ignores frames without a face', () => {
    const d = createEmergencyDetector('lookUp')
    expect(hold(d, 0, 5000, { faceLost: true, projectedY: -0.3 })).toBe(0)
  })
})

describe('emergency detector, eyes closed', () => {
  it('fires after the eyes stay closed for the hold', () => {
    const d = createEmergencyDetector('eyesClosed')
    expect(hold(d, 0, EMERGENCY_HOLD_MS.eyesClosed + 100, { blinkLeft: 0.95, blinkRight: 0.95 })).toBe(1)
  })

  it('never fires when switched off', () => {
    const d = createEmergencyDetector('off')
    expect(hold(d, 0, 10_000, { projectedY: -0.5, blinkLeft: 1, blinkRight: 1 })).toBe(0)
  })
})

describe('the gesture cannot fire by accident in normal use', () => {
  it('keeps the existing holds: two seconds looking up, three seconds with the eyes closed', () => {
    expect(EMERGENCY_HOLD_MS.lookUp).toBe(2000)
    expect(EMERGENCY_HOLD_MS.eyesClosed).toBe(3000)
  })
  it('needs the head above the top of the screen: resting on the top edge, or just short of the line, never fires', () => {
    const d = createEmergencyDetector('lookUp')
    expect(hold(d, 0, 60_000, { projectedY: 0 })).toBe(0)
    expect(hold(d, 61_000, 120_000, { projectedY: LOOK_UP_Y })).toBe(0)
    expect(hold(d, 121_000, 180_000, { projectedY: LOOK_UP_Y + 0.01 })).toBe(0)
  })
  it('does not fire from a series of short looks up that each end before the hold', () => {
    const d = createEmergencyDetector('lookUp')
    let fired = 0
    let t = 0
    for (let i = 0; i < 30; i += 1) {
      fired += hold(d, t, t + EMERGENCY_HOLD_MS.lookUp - 200, { projectedY: -0.3 })
      t += EMERGENCY_HOLD_MS.lookUp + 200
      fired += hold(d, t - 200, t, { projectedY: 0.4 })
    }
    expect(fired).toBe(0)
  })
  it('starts counting again from zero when the face is lost for a moment in the middle of a look up', () => {
    const d = createEmergencyDetector('lookUp')
    expect(hold(d, 0, 1500, { projectedY: -0.3 })).toBe(0)
    d.onFrame(input({ faceLost: true, projectedY: -0.3, timestampMs: 1533 }))
    expect(hold(d, 1566, 1566 + EMERGENCY_HOLD_MS.lookUp - 200, { projectedY: -0.3 })).toBe(0)
  })
  it('does not show a warning ring for a short look up, so normal movement shows nothing', () => {
    const d = createEmergencyDetector('lookUp')
    let ring = 0
    for (let t = 0; t <= 400; t += 33) ring = Math.max(ring, d.onFrame(input({ projectedY: -0.3, timestampMs: t })).progress)
    expect(ring).toBe(0)
  })
  it('ordinary blinks never count as eyes closed, however often they come', () => {
    const d = createEmergencyDetector('eyesClosed')
    let fired = 0
    let t = 0
    for (let i = 0; i < 200; i += 1) {
      fired += hold(d, t, t + 400, { blinkLeft: 0.95, blinkRight: 0.95 })
      t += 600
      fired += hold(d, t - 200, t, { blinkLeft: 0.02, blinkRight: 0.02 })
    }
    expect(fired).toBe(0)
  })
  it('needs both eyes: one closed eye never fires', () => {
    const d = createEmergencyDetector('eyesClosed')
    expect(hold(d, 0, 20_000, { blinkLeft: 0.95, blinkRight: 0.1 })).toBe(0)
  })
  it('is off when the caregiver turns it off, whatever the head does', () => {
    const d = createEmergencyDetector('lookUp')
    d.setTrigger('off')
    expect(hold(d, 0, 20_000, { projectedY: -1, blinkLeft: 1, blinkRight: 1 })).toBe(0)
  })
  it('after a change of trigger, the hold starts from zero', () => {
    const d = createEmergencyDetector('lookUp')
    hold(d, 0, 1800, { projectedY: -0.3 })
    d.setTrigger('lookUp')
    expect(hold(d, 1833, 1833 + 1500, { projectedY: -0.3 })).toBe(0)
  })
})