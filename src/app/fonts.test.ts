/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'src/app/theme.css'), 'utf8')
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')

describe('self hosted fonts and assets (R2.2, R3.1, R21.1)', () => {
  it('imports only relative or package paths', () => {
    const imports = [...css.matchAll(/@import\s+(?:url\()?["']([^"']+)["']/g)].map((m) => m[1] ?? '')
    expect(imports.length).toBeGreaterThan(0)
    for (const target of imports) {
      expect(target, target).not.toMatch(/^(https?:)?\/\//)
    }
  })

  it('has no url() that points to another site (data URIs are allowed)', () => {
    const urls = [...css.matchAll(/url\(\s*(["']?)([^)"']+)\1/g)].map((m) => m[2] ?? '')
    for (const target of urls) {
      if (target.startsWith('data:')) continue
      expect(target, target).not.toMatch(/^(https?:)?\/\//)
    }
  })

  it('imports the latin and devanagari subsets of the three font packages', () => {
    for (const file of [
      '@fontsource/cinzel/latin-600.css',
      '@fontsource/cinzel/latin-700.css',
      '@fontsource/atkinson-hyperlegible/latin-400.css',
      '@fontsource/atkinson-hyperlegible/latin-700.css',
      '@fontsource/noto-sans-devanagari/devanagari-400.css',
      '@fontsource/noto-sans-devanagari/devanagari-600.css',
      '@fontsource/noto-sans-devanagari/devanagari-700.css',
    ]) {
      expect(css, file).toContain(`"${file}"`)
      expect(() => readFileSync(resolve(process.cwd(), 'node_modules', file))).not.toThrow()
    }
  })

  it('keeps the grain data URI under 1 KB with the alpha cap at 0.08', () => {
    const m = /url\("(data:image\/svg\+xml,[^"]+)"\)/.exec(css)
    expect(m).not.toBeNull()
    const uri = m?.[1] ?? ''
    expect(uri.length).toBeLessThan(1024)
    expect(decodeURIComponent(uri)).toContain("tableValues='0 0.04 0.08 0.08'")
  })

  it('preloads two same origin fonts in index.html', () => {
    const links = [...indexHtml.matchAll(/<link[^>]+rel="preload"[^>]*>/g)].map((m) => m[0])
    expect(links).toHaveLength(2)
    for (const link of links) {
      expect(link).toContain('as="font"')
      expect(link).toContain('crossorigin')
      expect(link).not.toMatch(/href="(https?:)?\/\//)
    }
  })

  it('sets a type size token for every role in the scale at all three width classes', () => {
    const roles = [
      'display-xl', 'display-lg', 'display-md', 'emergency-title', 'partner', 'reply', 'need',
      'key-letter', 'key-label', 'body', 'history', 'caption', 'eyebrow', 'mono',
    ]
    for (const role of roles) {
      expect(css, role).toContain(`--fs-${role}:`)
      expect(css, role).toContain(`.t-${role} {`)
    }
    expect(css).toContain('@media (min-width: 1280px)')
    expect(css).toContain('@media (min-width: 1600px)')
  })

  it('never sets a body text token under 16 px, and Cinzel roles are 24 px or more', () => {
    const sizes = new Map<string, number[]>()
    for (const m of css.matchAll(/--fs-([a-z-]+):\s*(\d+)px;/g)) {
      const list = sizes.get(m[1] ?? '') ?? []
      list.push(Number(m[2]))
      sizes.set(m[1] ?? '', list)
    }
    for (const [role, list] of sizes) {
      if (role === 'mono') continue // debug overlay, the one documented exception
      for (const px of list) expect(px, `${role} ${px}px`).toBeGreaterThanOrEqual(16)
    }
    for (const role of ['display-xl', 'display-lg', 'display-md', 'emergency-title', 'key-letter']) {
      for (const px of sizes.get(role) ?? []) expect(px, `${role} ${px}px`).toBeGreaterThanOrEqual(24)
    }
  })
})
