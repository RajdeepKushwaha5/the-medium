/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

/**
 * Helpers for the boundary tests: they read the source tree and fail when a module reaches into
 * something it must not touch (structure.md "Module responsibilities and boundary rules").
 */
export interface SourceFile {
  /** Path from the repository root, with forward slashes: `src/board/Tile.tsx`. */
  path: string
  /** File text with comments removed, so a note about a forbidden call is not a call. */
  code: string
}

const ROOT = process.cwd()

export function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === 'node_modules' || name === 'dist') continue
      walk(full, out)
    } else if (/\.(ts|tsx)$/.test(name)) {
      out.push(full)
    }
  }
}

/** Every .ts and .tsx file under the given folders (default: src), comments stripped. */
export function sourceFiles(folders: string[] = ['src']): SourceFile[] {
  const files: string[] = []
  for (const folder of folders) walk(resolve(ROOT, folder), files)
  return files.map((full) => ({
    path: relative(ROOT, full).replace(/\\/g, '/'),
    code: stripComments(readFileSync(full, 'utf8')),
  }))
}

/** Boundary tests name the forbidden words, so they are not scanned themselves. */
export function isBoundaryTest(file: SourceFile): boolean {
  return /(^|\/)boundaries\.[a-z]+\.test\.ts$/.test(file.path) || file.path === 'src/test/sourceFiles.ts'
}

/** Files that match, with the line number of the first hit, for readable failures. */
export function findIn(files: SourceFile[], pattern: RegExp): string[] {
  const hits: string[] = []
  for (const file of files) {
    if (isBoundaryTest(file)) continue
    const lines = file.code.split('\n')
    lines.forEach((line, i) => {
      if (pattern.test(line)) hits.push(`${file.path}:${i + 1}: ${line.trim()}`)
    })
  }
  return hits
}
