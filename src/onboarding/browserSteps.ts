/**
 * browserSteps.ts
 * The steps that turn a blocked camera back on, in the words of the browser the person is using
 * (board-ui R6.4, design.md section 5.9). Pure: it reads only the user agent string it is given.
 */
export type BrowserName = 'edge' | 'chrome' | 'firefox' | 'safari' | 'other'
export interface BrowserSteps {
  browser: BrowserName
  /** Plain name for the heading, for example "Chrome". Empty when the browser is not known. */
  label: string
  steps: string[]
}
const CHROME_STEPS = [
  'Click the camera icon at the right of the address bar.',
  'Choose Allow.',
  'Choose Try again below.',
]
const FIREFOX_STEPS = [
  'Click the camera icon at the left of the address bar.',
  'Remove "Blocked" next to Use the Camera.',
  'Choose Try again below.',
]
const SAFARI_STEPS = [
  'Open the Safari menu and choose Settings for This Website.',
  'Set Camera to Allow.',
  'Choose Try again below.',
]
const OTHER_STEPS = [
  'Find the camera icon in the address bar, or open this site\u2019s permissions in the browser settings.',
  'Allow the camera for this site.',
  'Choose Try again below.',
]
/** Edge and Opera also say "Chrome" in their user agent, so they are checked first. */
export function stepsForBrowser(userAgent: string): BrowserSteps {
  const ua = userAgent
  if (/\bEdg(e|A|iOS)?\//.test(ua)) return { browser: 'edge', label: 'Edge', steps: CHROME_STEPS }
  if (/\b(Firefox|FxiOS)\//.test(ua)) return { browser: 'firefox', label: 'Firefox', steps: FIREFOX_STEPS }
  if (/\b(Chrome|CriOS|Chromium)\//.test(ua) && !/\bOPR\//.test(ua)) return { browser: 'chrome', label: 'Chrome', steps: CHROME_STEPS }
  if (/\bSafari\//.test(ua) && /\bVersion\//.test(ua)) return { browser: 'safari', label: 'Safari', steps: SAFARI_STEPS }
  return { browser: 'other', label: '', steps: OTHER_STEPS }
}
