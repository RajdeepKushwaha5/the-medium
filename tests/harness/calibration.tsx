/**
 * A page for the screenshot script only (tests/screenshots/onboarding.shots.ts). It is not part of
 * the app and the production build does not include it (Vite builds index.html only).
 *
 * Real calibration needs a live face, so this page mounts the real CalibrationFlow with a scripted
 * CalibrationSource. The script sets `window.__fake` to move the head, hide the face, or change the
 * positioning readings. The preview shows a drawn stand-in face, because a headless browser has no camera.
 */
import { createRoot } from 'react-dom/client'
import '../../src/app/theme.css'
import { computePositioningHint } from '../../src/input/calibration.ts'
import type { CalibrationSource } from '../../src/input/calibrationSource.ts'
import CalibrationFlow from '../../src/onboarding/CalibrationFlow.tsx'
interface Fake {
  yaw: number
  pitch: number
  faceLost: boolean
  /** Moves the head all the time, so no dot is ever held still. */
  wobble: boolean
  faceWidthFraction: number
  brightness: number
}
declare global {
  interface Window {
    __fake: Fake
  }
}
window.__fake = { yaw: 0, pitch: 0, faceLost: false, wobble: false, faceWidthFraction: 0.42, brightness: 0.6 }
/** A canvas with a calm drawn face, used as the picture in the preview. */
function standInStream(): MediaStream {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 480
  const g = canvas.getContext('2d')
  if (g) {
    const wall = g.createLinearGradient(0, 0, 640, 480)
    wall.addColorStop(0, '#3a2c20')
    wall.addColorStop(1, '#17110c')
    g.fillStyle = wall
    g.fillRect(0, 0, 640, 480)
    g.fillStyle = '#c99872'
    g.beginPath()
    g.ellipse(320, 250, 118, 156, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#2a1a10'
    g.beginPath()
    g.ellipse(320, 130, 124, 70, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = '#1b1008'
    for (const x of [278, 362]) {
      g.beginPath()
      g.ellipse(x, 235, 13, 8, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.strokeStyle = '#7d4d3a'
    g.lineWidth = 6
    g.beginPath()
    g.arc(320, 322, 34, 0.15 * Math.PI, 0.85 * Math.PI)
    g.stroke()
    g.fillStyle = '#34495e'
    g.beginPath()
    g.ellipse(320, 470, 190, 90, 0, Math.PI, 0)
    g.fill()
  }
  return canvas.captureStream(5)
}
const source: CalibrationSource = {
  getPose: () => {
    const f = window.__fake
    const wobble = f.wobble ? Math.sin(performance.now() / 150) * 7 : 0
    return { yaw: f.yaw + wobble, pitch: f.pitch + wobble, faceLost: f.faceLost }
  },
  getBlinks: () => ({ blinkLeft: 0.05, blinkRight: 0.05 }),
  getPositioning: () => {
    const f = window.__fake
    return {
      faceLost: f.faceLost,
      faceWidthFraction: f.faceLost ? 0 : f.faceWidthFraction,
      brightness: f.brightness,
      hint: computePositioningHint(f.faceLost, f.faceLost ? 0 : f.faceWidthFraction, f.brightness),
    }
  },
  attachPreview: (target) => {
    target.srcObject = standInStream()
    void target.play().catch(() => undefined)
    return () => {
      target.srcObject = null
    }
  },
}
const root = document.getElementById('root')
if (!root) throw new Error('no root')
createRoot(root).render(<CalibrationFlow source={source} onComplete={() => undefined} onSkip={() => undefined} />)
