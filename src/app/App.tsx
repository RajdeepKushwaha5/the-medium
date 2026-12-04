import { useCallback, useEffect, useState } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { createCalibrationSource } from '@/input/calibrationSource.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { unlockAudio } from '@/safety/alarm.ts'
import { loadCalibration } from '@/profile/profile.ts'
import { settingsStore, useSettings, useSpeaker } from '@/settings/store.ts'
import { SettingsPanel } from '@/settings/SettingsPanel.tsx'
import { partnerListener } from '@/voice/listen.ts'
import { stopSpeaking } from '@/voice/speak.ts'
import CameraPermission from '@/onboarding/CameraPermission.tsx'
import CalibrationFlow from '@/onboarding/CalibrationFlow.tsx'
import { Board } from '@/board/Board.tsx'
import { PlanchetteCursor } from '@/board/PlanchetteCursor.tsx'
import { DebugOverlay } from '@/board/DebugOverlay.tsx'
import { EmergencyOverlay } from '@/board/EmergencyOverlay.tsx'
import { LoadingScreen } from '@/onboarding/LoadingScreen.tsx'
import { ModelErrorScreen } from '@/onboarding/ModelErrorScreen.tsx'
import { FaceLostBanner } from '@/board/FaceLostBanner.tsx'
import { Tour } from '@/tour/Tour.tsx'
import { useDensity } from './density.ts'
import { requestFullscreen } from './fullscreen.ts'
import { Landing } from './Landing.tsx'
import { WindowTooSmall } from './WindowTooSmall.tsx'

type Screen = 'landing' | 'camera' | 'loading' | 'calibrate' | 'board' | 'tour'

/** What calibration may ask of the engine: pose, blinks, positioning and a preview. No camera pixels (R22). */
const calibrationSource = createCalibrationSource(engine)

export default function App() {
  const settings = useSettings()
  const speaker = useSpeaker()
  const snap = useEngineSnapshot()
  const density = useDensity()
  const [screen, setScreen] = useState<Screen>('landing')
  /** After face tracking failed, the camera screen asks at once: the permission is already given. */
  const [autoRequest, setAutoRequest] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Keep the engine in step with the caregiver's settings.
  useEffect(() => {
    engine.configure({
      mode: settings.mode,
      dwellMs: settings.dwellMs,
      scanMs: settings.scanMs,
      emergencyTrigger: settings.emergencyTrigger,
      chime: settings.chime,
    })
  }, [settings.mode, settings.dwellMs, settings.scanMs, settings.emergencyTrigger, settings.chime])

  useEffect(() => {
    engine.setEmergencyArmed(screen === 'board')
  }, [screen])

  // Browsers only allow sound after a gesture; the first click unlocks the alarm for later.
  useEffect(() => {
    const unlock = (): void => unlockAudio()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  // D toggles the tracking numbers, when no text field has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase()
      if (e.key.toLowerCase() !== 'd' || e.ctrlKey || e.metaKey || ['input', 'textarea', 'select'].includes(tag)) return
      settingsStore.set({ debug: !settingsStore.get().debug })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Once face tracking is running, use the saved calibration or ask for one.
  useEffect(() => {
    if (screen !== 'loading' || snap.status !== 'running') return
    let cancelled = false
    void loadCalibration()
      .catch(() => null)
      .then((saved) => {
        if (cancelled) return
        if (saved) {
          engine.setCalibration(saved)
          setScreen('board')
        } else {
          setScreen('calibrate')
        }
      })
    return () => {
      cancelled = true
    }
  }, [screen, snap.status])

  const startMouse = useCallback(() => {
    engine.startMouse()
    setScreen('board')
  }, [])

  const exit = useCallback(() => {
    setSettingsOpen(false)
    partnerListener.stop()
    stopSpeaking()
    engine.clearEmergency()
    engine.stop()
    setScreen('landing')
  }, [])

  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  const startCamera = useCallback(() => {
    // Best effort: a refusal changes nothing (R4.5).
    void requestFullscreen()
    setAutoRequest(false)
    setScreen('camera')
  }, [])
  const retryCamera = useCallback(() => {
    engine.stop()
    setAutoRequest(true)
    setScreen('camera')
  }, [])
  let content
  if (screen !== 'landing' && density === 'tooSmall') {
    content = <WindowTooSmall />
  } else if (screen === 'landing') {
    // One Start button; the mouse path is offered on the camera screen (R5.3).
    content = <Landing onStart={startCamera} onTryTour={() => setScreen('tour')} />
  } else if (screen === 'tour') {
    content = <Tour onStartWithCamera={startCamera} onExit={() => setScreen('landing')} />
  } else if (screen === 'camera') {
    content = (
      <CameraPermission
        autoRequest={autoRequest}
        onGranted={(stream) => {
          void engine.startCamera(stream)
          setScreen('loading')
        }}
        onMouse={startMouse}
        onBack={() => setScreen('landing')}
      />
    )
  } else if (screen === 'loading') {
    content =
      snap.status === 'error' ? (
        <ModelErrorScreen detail={snap.error} onRetry={retryCamera} onMouse={startMouse} />
      ) : (
        <LoadingScreen message="Waking the planchette..." />
      )  } else if (screen === 'calibrate') {
    content = (
      <CalibrationFlow
        source={calibrationSource}
        onComplete={(data) => {
          engine.setCalibration(data)
          setScreen('board')
        }}
        onSkip={() => setScreen('board')}
      />
    )
  } else {
    content = <Board settings={settings} speaker={speaker} onOpenSettings={() => setSettingsOpen(true)} />
  }

  return (
    <>
      {content}
      {screen === 'board' && <PlanchetteCursor />}
      {screen === 'board' && <FaceLostBanner />}
      <EmergencyOverlay settings={settings} />
      <DebugOverlay visible={settings.debug && screen !== 'landing'} />
      <SettingsPanel
        open={settingsOpen}
        onClose={closeSettings}
        onRecalibrate={
          snap.source === 'camera'
            ? () => {
                setSettingsOpen(false)
                setScreen('calibrate')
              }
            : null
        }
        onExit={exit}
      />
    </>
  )
}
