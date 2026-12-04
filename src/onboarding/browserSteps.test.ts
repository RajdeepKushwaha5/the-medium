import { describe, expect, it } from 'vitest'
import { stepsForBrowser } from './browserSteps.ts'
const UA = {
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  opera: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 OPR/111.0.0.0',
}
describe('stepsForBrowser (R6.4)', () => {
  it('gives the address bar steps for Chrome', () => {
    const r = stepsForBrowser(UA.chrome)
    expect(r.browser).toBe('chrome')
    expect(r.steps[0]).toContain('right of the address bar')
    expect(r.steps).toHaveLength(3)
  })
  it('recognises Edge before Chrome, with the same steps', () => {
    expect(stepsForBrowser(UA.edge).browser).toBe('edge')
    expect(stepsForBrowser(UA.edge).steps).toEqual(stepsForBrowser(UA.chrome).steps)
  })
  it('gives the "Blocked" steps for Firefox, with the icon on the left', () => {
    const r = stepsForBrowser(UA.firefox)
    expect(r.browser).toBe('firefox')
    expect(r.steps[0]).toContain('left of the address bar')
    expect(r.steps.join(' ')).toContain('Blocked')
  })
  it('gives the website settings steps for Safari, and does not mistake Chrome for it', () => {
    const r = stepsForBrowser(UA.safari)
    expect(r.browser).toBe('safari')
    expect(r.steps.join(' ')).toContain('Settings for This Website')
    expect(stepsForBrowser(UA.chrome).browser).not.toBe('safari')
  })
  it('gives generic steps for an unknown browser, an empty string and Opera', () => {
    for (const ua of ['', 'SomeBrowser/1.0', UA.opera]) {
      const r = stepsForBrowser(ua)
      expect(r.browser).toBe('other')
      expect(r.label).toBe('')
      expect(r.steps.length).toBeGreaterThanOrEqual(2)
    }
  })
  it('always ends with the Try again step', () => {
    for (const ua of Object.values(UA)) {
      const steps = stepsForBrowser(ua).steps
      expect(steps[steps.length - 1]).toContain('Try again')
    }
  })
})
