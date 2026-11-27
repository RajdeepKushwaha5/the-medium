import { useCallback, useEffect, useMemo, useState } from 'react'
import { engine } from '@/input/inputEngine.ts'
import { useEngineSnapshot } from '@/input/useEngine.ts'
import { unlockAudio } from '@/safety/alarm.ts'
import { loadCalibration } from '@/profile/profile.ts'
import { settingsStore, useSettings, useSpeaker } from '@/settings/store.ts'
import { SettingsPanel } from '@/settings/SettingsPanel.tsx'
import { partnerListener } from '@/voice/listen.ts'
import { stopSpeaking } from '@/voice/speak.ts'
import CameraPermission from '@/onboarding/CameraPermission.tsx'
import CalibrationFlow, { type PoseSource } from '@/onboarding/CalibrationFlow.tsx'
import { Board } from '@/board/Board.tsx'
import { PlanchetteCursor } from '@/board/PlanchetteCursor.tsx'
import { DebugOverlay, EmergencyOverlay, FaceLostBanner, LoadingScreen } from '@/board/Overlays.tsx'
import { Landing } from './Landing.tsx'

type Screen = 'landing' | 'camera' | 'loading' | 'calibrate' | 'board'

export default function App() {
  const settings = useSettings()
  const speaker = useSpeaker()
  const snap = useEngineSnapshot()
  const [screen, setScreen] = useState<Screen>('landing')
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

  const poseSource = useMemo<PoseSource>(
    () => ({
      getPose: () => {
        const raw = engine.getRawFrame()
        return raw ? { yaw: raw.yaw, pitch: raw.pitch, faceLost: raw.faceLost } : { yaw: 0, pitch: 0, faceLost: true }
      },
      getBlinks: () => {
        const raw = engine.getRawFrame()
        return { blinkLeft: raw?.blinkLeft ?? 0, blinkRight: raw?.blinkRight ?? 0 }
      },
      videoEl: screen === 'calibrate' ? engine.getVideoElement() : null,
      getFaceInfo: () => ({
        faceLost: engine.getRawFrame()?.faceLost ?? true,
        faceWidthFraction: engine.getFaceWidthFraction(),
      }),
    }),
    [screen],
  )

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

  let content
  if (screen === 'landing') {
    content = <Landing onStartCamera={() => setScreen('camera')} onStartMouse={startMouse} />
  } else if (screen === 'camera') {
    content = (
      <>
        <CameraPermission
          onGranted={(stream) => {
            void engine.startCamera(stream)
            setScreen('loading')
          }}
        />
        <div className="fixed inset-x-0 bottom-6 flex justify-center gap-3">
          <button type="button" onClick={() => setScreen('landing')} className="rounded-full border border-brass-700 px-5 py-2.5 text-parchment/80">
            Back
          </button>
          <button type="button" onClick={startMouse} className="rounded-full border border-brass-500 px-5 py-2.5 text-brass-300">
            Use the mouse instead
          </button>
        </div>
      </>
    )
  } else if (screen === 'loading') {
    content =
      snap.status === 'error' ? (
        <div className="wood flex h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
          <p className="engraved text-2xl">{snap.error}</p>
          <p className="max-w-md text-parchment/80">You can still use the board with a mouse, a keyboard or a single switch.</p>
          <button type="button" onClick={startMouse} className="rounded-2xl border border-brass-300 bg-gradient-to-b from-brass-300 to-brass-500 px-7 py-4 font-bold text-wood-900">
            Use the mouse instead
          </button>
        </div>
      ) : (
        <LoadingScreen message="Waking the planchette..." />
      )
  } else if (screen === 'calibrate') {
    content = (
      <CalibrationFlow
        poseSource={poseSource}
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
