import { describe, expect, it } from 'vitest'
import { findIn, sourceFiles, stripComments } from './sourceFiles.ts'

/**
 * structure.md: "src/input owns all sensor data: camera, MediaPipe, face tracking, cursor mapping,
 * gestures, calibration logic. Nothing outside this folder touches MediaPipe or the camera stream."
 * Board-ui R22.3 and R21.2. Test files are scanned too, so a fake cannot hide a violation.
 */
const all = sourceFiles()
const outsideInput = all.filter((f) => !f.path.startsWith('src/input/'))

describe('camera and pixels stay inside src/input (R22.3)', () => {
  const forbidden: [string, RegExp][] = [
    ['drawImage', /\bdrawImage\b/],
    ['getImageData', /\bgetImageData\b/],
    ['captureStream', /\bcaptureStream\b/],
    ['getUserMedia', /\bgetUserMedia\b/],
    ['srcObject', /\bsrcObject\b/],
    ['getVideoElement', /\bgetVideoElement\b/],
  ]
  for (const [name, pattern] of forbidden) {
    it(`no file outside src/input uses ${name}`, () => {
      expect(findIn(outsideInput, pattern)).toEqual([])
    })
  }

  it('scans a real number of files (the check is not vacuous)', () => {
    expect(outsideInput.length).toBeGreaterThan(20)
    expect(all.some((f) => f.path === 'src/input/camera.ts' && /getUserMedia/.test(f.code))).toBe(true)
    expect(all.some((f) => f.path === 'src/input/brightness.ts' && /getImageData/.test(f.code))).toBe(true)
  })
})

describe('MediaPipe stays inside src/input', () => {
  it('no file outside src/input imports @mediapipe/tasks-vision', () => {
    expect(findIn(outsideInput, /@mediapipe\//)).toEqual([])
  })
})

describe('the calibration screen takes its data from the calibration source (R22.1)', () => {
  const flow = all.find((f) => f.path === 'src/onboarding/CalibrationFlow.tsx')

  it('exists and receives a CalibrationSource', () => {
    expect(flow).toBeDefined()
    expect(flow?.code).toContain("from '@/input/calibrationSource.ts'")
  })

  it('has no canvas and no video element lookups of its own', () => {
    expect(flow?.code).not.toMatch(/createElement\(\s*['"]canvas['"]/)
    expect(flow?.code).not.toMatch(/PoseSource|getFaceInfo|videoEl\b/)
  })
})

describe('the engine does not hand out its video element (R22.2)', () => {
  it('has no public getVideoElement and keeps the video private', () => {
    const engine = all.find((f) => f.path === 'src/input/inputEngine.ts')
    expect(engine?.code).not.toMatch(/getVideoElement/)
    expect(engine?.code).toMatch(/private video:/)
  })
})

describe('the boundary scanner itself', () => {
  it('reports a violation with its file and line', () => {
    const hits = findIn([{ path: 'src/board/X.tsx', code: 'const a = 1\nel.srcObject = stream' }], /\bsrcObject\b/)
    expect(hits).toEqual(['src/board/X.tsx:2: el.srcObject = stream'])
  })

  it('ignores a mention in a comment', () => {
    const code = stripComments('// no getImageData here\nconst x = 1 /* drawImage */')
    expect(findIn([{ path: 'src/a.ts', code }], /\bgetImageData\b|\bdrawImage\b/)).toEqual([])
  })

  it('does not scan the boundary tests themselves', () => {
    expect(findIn([{ path: 'src/test/boundaries.input.test.ts', code: 'srcObject' }], /srcObject/)).toEqual([])
  })
})
