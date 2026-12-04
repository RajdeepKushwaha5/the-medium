# Design: board-ui

Read with requirements.md (R-numbers) and tasks.md. Nothing here is code to paste; values are the spec the code must match.

## 0. Overview

The redesign keeps the current architecture (engine store outside React, `Tile` hit testing through `data-tile-id`, offline-first suggestions) and changes four things:

1. **A design system**: tokens with measured contrast, a type scale, wood and brass surfaces, one tile component with defined states, one motion table.
2. **One layout system** for the board: a two column rail, a strip, a page area and a history strip, sized by three densities so every state fits with no scrolling and every target is 120 px or more. The letter board takes the full screen to make that possible.
3. **Every screen and state designed** and listed in a dev-only gallery so each one can be reviewed and tested.
4. **Three boundary fixes** from structure.md: calibration preview API, debug snapshot, profile as single source of persisted data.

Assumptions (change any of them in review): English is the default language and Hindi gets the same layouts; the speaker uses dwell most of the time; judges open the app windowed on a laptop, so compact density matters as much as roomy.

---

## 1. Colour tokens (`src/app/theme.css`, `@theme`)

### 1.1 Surfaces and text

| Token | Value | Use |
|---|---|---|
| `--color-wood-950` | `#0a0502` | Panels on wood, input fields, ring underlay, dark ink |
| `--color-wood-900` | `#110904` | Page background base, ink on brass |
| `--color-wood-800` | `#1b1008` | Raised bands (history strip) |
| `--color-wood-700` | `#2a190c` | Plaque face |
| `--color-wood-600` | `#3a2413` | Plaque pressed, switch track off |
| `--color-wood-500` | `#4d321b` | Decorative bevels only (no text) |
| `--color-parchment` | `#f3e6c8` | Main text |
| `--color-parchment-muted` | `#d6c7a3` | Secondary text, placeholders (replaces every `/70`, `/60`, `/45` opacity) |
| `--color-brass-200` | `#fbe7b4` | Lit tile face, headings on dark panels |
| `--color-brass-300` | `#f0cf7e` | Brass face top, engraved titles, "You" label |
| `--color-brass-400` | `#e2b85c` | Brass face middle, small labels on wood |
| `--color-brass-500` | `#c9963b` | Brass face bottom, borders, rules |
| `--color-brass-700` | `#7a5a22` | Decoration only (rivets, shadows). Never text, never a border |
| `--color-glow` | `#ffd27a` | Hover and focus ring, progress ring, caret |
| `--color-ember` | `#e8783f` | Warnings on a panel (not on bare wood) |
| `--color-danger` | `#ff5f52` | Danger borders and icons on a panel |
| `--color-calm` | `#8fd6a0` | "On" and "listening" |
| `--color-danger-bg` | `#5a160e` | Help tile face |
| `--color-alarm-a` | `#7a0c06` | Emergency background (static, and low phase) |
| `--color-alarm-b` | `#a3140b` | Emergency background (high phase) |
| `--color-disabled` | `#a39578` | Disabled text |
| `--color-scrim` | `rgb(10 5 2 / 0.72)` | Dim layer behind dialogs and when the face is lost (0.6 for the page dim) |

Typography tokens: `--font-display` Cinzel, `--font-body` Atkinson Hyperlegible, then Noto Sans Devanagari for `:lang(hi)`.

Removed: `--color-wood`, `--color-surface`, `--color-brass`, `--color-text`, `--color-warning`.

### 1.2 Wood and glow rules

- Worst case bare wood is wood-900 with candle glow (18 percent) and grain (8 percent) stacked: about `#4c3924`. Only parchment, parchment-muted, brass-200, brass-300 and brass-400 are allowed as text on bare wood. Ember, danger, brass-500 and calm text go on a wood-950 or wood-700 panel.
- Brass-700 is 3.11:1 on wood-900 and 2.67:1 on wood-700, so it is never used for text or borders.

### 1.3 Contrast table (WCAG 2.2 AA)

Ratios computed with the WCAG relative luminance formula. "Need" is 4.5 for text under 24 px, 3 for large text, borders, rings and indicators. The test in task 2 recomputes every row.

| # | Foreground on background | Ratio | Need | Pass |
|---|---|---|---|---|
| 1 | parchment on wood-900 | 15.93 | 4.5 | yes |
| 2 | parchment on wood-800 | 15.09 | 4.5 | yes |
| 3 | parchment on wood-700 | 13.65 | 4.5 | yes |
| 4 | parchment on wood-600 | 11.77 | 4.5 | yes |
| 5 | parchment on wood-950 (input, banner) | 16.38 | 4.5 | yes |
| 6 | parchment-muted on wood-900 | 11.79 | 4.5 | yes |
| 7 | parchment-muted on wood-700 | 10.10 | 4.5 | yes |
| 8 | parchment-muted on wood-600 | 8.71 | 4.5 | yes |
| 9 | parchment-muted on wood-950 (placeholder) | 12.13 | 4.5 | yes |
| 10 | brass-200 on wood-900 | 16.15 | 4.5 | yes |
| 11 | brass-200 on wood-700 | 13.83 | 4.5 | yes |
| 12 | brass-300 on wood-900 | 13.09 | 4.5 | yes |
| 13 | brass-300 on wood-700 | 11.21 | 4.5 | yes |
| 14 | brass-300 on wood-950 | 13.45 | 4.5 | yes |
| 15 | brass-400 on wood-900 | 10.56 | 4.5 | yes |
| 16 | brass-400 on wood-700 | 9.05 | 4.5 | yes |
| 17 | brass-500 on wood-900 (borders, rules) | 7.43 | 3 | yes |
| 18 | brass-500 on wood-700 (borders) | 6.36 | 3 | yes |
| 19 | wood-900 on brass-300 (brass face top) | 13.09 | 4.5 | yes |
| 20 | wood-900 on brass-400 (face middle) | 10.56 | 4.5 | yes |
| 21 | wood-900 on brass-500 (face bottom, no shade) | 7.43 | 4.5 | yes |
| 22 | wood-900 on brass-500 with 10 percent black shade | 6.09 | 4.5 | yes |
| 23 | wood-900 on brass-200 (lit tile) | 16.15 | 4.5 | yes |
| 24 | parchment on hovered plaque (`#594022`) | 7.78 | 4.5 | yes |
| 25 | brass-300 on hovered plaque | 6.39 | 4.5 | yes |
| 26 | white on danger-bg | 13.50 | 4.5 | yes |
| 27 | danger on wood-900 (border, icon) | 6.58 | 3 | yes |
| 28 | danger on wood-700 | 5.64 | 3 | yes |
| 29 | ember on wood-900 | 6.75 | 4.5 | yes |
| 30 | ember on wood-700 | 5.78 | 4.5 | yes |
| 31 | ember on wood-950 | 6.94 | 4.5 | yes |
| 32 | calm on wood-900 | 11.55 | 3 | yes |
| 33 | calm on wood-700 | 9.89 | 3 | yes |
| 34 | wood-900 on calm (switch knob on track) | 11.55 | 3 | yes |
| 35 | glow on wood-900 (focus, caret) | 13.86 | 3 | yes |
| 36 | glow on wood-700 | 11.87 | 3 | yes |
| 37 | glow on wood-950 (ring over underlay) | 14.25 | 3 | yes |
| 38 | wood-950 on brass-400 (ring underlay vs brass tile) | 10.86 | 3 | yes |
| 39 | wood-950 on brass-200 (underlay vs lit tile) | 16.60 | 3 | yes |
| 40 | danger on wood-950 (emergency ring) | 6.77 | 3 | yes |
| 41 | brass-400 face on wood-900 (tile vs background) | 10.56 | 3 | yes |
| 42 | white on alarm-a | 11.15 | 4.5 | yes |
| 43 | white on alarm-b | 7.89 | 4.5 | yes |
| 44 | alarm-a on white (stop button text) | 11.15 | 4.5 | yes |
| 45 | disabled on wood-700 | 5.73 | 4.5 (kept readable) | yes |
| 46 | parchment on page dim (wood-950 at 72 percent over wood-700) | 15.74 | 4.5 | yes |
| 47 | worst case wood: parchment | 8.84 | 4.5 | yes |
| 48 | worst case wood: parchment-muted | 6.55 | 4.5 | yes |
| 49 | worst case wood: brass-300 | 7.26 | 4.5 | yes |
| 50 | worst case wood: brass-400 | 5.86 | 4.5 | yes |

Known non-pass, by design, and how it is handled:
- Lit brass-200 face against a neighbouring brass-400 tile is 1.53:1. The lit tile therefore always carries a check badge and `aria-current` (R1.5).
- brass-500, ember and danger on worst case bare wood are 4.12, 3.75 and 3.66. They are not allowed as text on bare wood (section 1.2).

---

## 2. Typography

### 2.1 Faces (all self-hosted through npm packages, no request leaves the origin)

| Role | Package | Weights | Notes |
|---|---|---|---|
| Display | `@fontsource/cinzel` | 600, 700 | Capital forms only. Never under 24 px. No Devanagari. |
| Tile and body | `@fontsource/atkinson-hyperlegible` | 400, 700 | Designed for low vision; distinct I, l, 1 and O, 0. |
| Hindi | `@fontsource/noto-sans-devanagari` | 400, 600, 700 | Add 700 (tiles are bold). Used for `:lang(hi)`. |
| Debug | system `ui-monospace` | 400 | No download. |

Import the `latin` and `devanagari` subset stylesheets only (for example `cinzel/latin-700.css`), so the browser downloads two or three small files per face. Preload the Cinzel 700 and Atkinson 700 latin files in `index.html` (same origin). `font-display: swap` (the Fontsource default).

### 2.2 Scale (px). S = width under 1280 (1024 design), M = 1280 to 1599 (1366 design), L = 1600 and up (1920 design)

| Token | Face, weight | S | M | L | Line height | Tracking | Use |
|---|---|---|---|---|---|---|---|
| `display-xl` | Cinzel 700 | 44 | 56 | 76 | 1.10 | 0.02em | Landing h1 |
| `display-lg` | Cinzel 700 | 32 | 40 | 56 | 1.15 | 0.04em | Screen titles (camera, calibration, settings) |
| `display-md` | Cinzel 600 | 24 | 28 | 36 | 1.20 | 0.06em | Section titles, dialog titles, tile page names where room |
| `emergency-title` | Cinzel 700 | 72 | 104 | 144 | 1.00 | 0.04em | "HELP NEEDED" |
| `partner` | Atkinson 700 | 28 | 30 | 40 | 1.25 | 0 | Strip text, banners, emergency sentence. Compact density uses 28 at every width |
| `reply` | Atkinson 700 | 26 | 30 | 42 | 1.25 | 0 | Reply tiles |
| `need` | Atkinson 700 | 28 | 32 | 44 | 1.20 | 0 | Quick need tiles |
| `key-letter` | Cinzel 700 | 44 | 52 | 72 | 1.00 | 0 | Letter keys |
| `key-label` | Atkinson 700 | 22 | 24 | 32 | 1.10 | 0.01em | Rail tiles, Space, Delete, Speak, predictions (predictions: 22 at S) |
| `body` | Atkinson 400 | 20 | 22 | 28 | 1.50 | 0 | Paragraphs, settings text |
| `history` | Atkinson 400 | 20 | 20 | 26 | 1.30 | 0 | History lines |
| `caption` | Atkinson 400 | 16 | 18 | 22 | 1.40 | 0 | Source notes, hints |
| `eyebrow` | Atkinson 700, uppercase | 16 | 16 | 20 | 1.20 | 0.16em | "THEY SAID", section labels |
| `mono` | system mono 400 | 14 | 14 | 16 | 1.30 | 0 | Debug overlay (exempt from the 16 px floor, caregiver diagnostic only) |

R2.4 says no text under 16 px. The debug overlay is the single exception, listed so the Playwright font check can allow `[data-debug]`.

Hindi line heights: reply 1.5, need 1.45, partner 1.45, key-label 1.3, body 1.7. Hindi sizes are the same as English.

### 2.3 Reply font step (`replyFontStep(text)`)

| Characters | Step | Size at M |
|---|---|---|
| 0 to 20 | 150 percent | 45 |
| 21 to 40 | 125 percent | 37.5 |
| 41 to 60 | 100 percent | 30 |
| 61 to 90 | 90 percent | 27 |

(`MAX_REPLY_CHARS` is 90.) Worst case, 90 Hindi characters at S: tile 350 x 246, inner 310 x 214, 26 x 0.9 = 23.4 px at line height 1.5 = 35 px, 6 lines = 210 px. It fits.

---

## 3. Surfaces

### 3.1 Wood background (class `.wood`)

Layers from top to bottom (all CSS, one inline SVG):

| # | Layer | Value |
|---|---|---|
| 1 | Candle pool | `radial-gradient(ellipse 70% 50% at 50% -8%, rgb(255 190 110 / 0.18), transparent 70%)` |
| 2 | Vignette | `radial-gradient(ellipse 120% 90% at 50% 115%, rgb(0 0 0 / 0.55), transparent 60%)` |
| 3 | Grain | SVG data URI, 512 x 256 tile, `feTurbulence type=fractalNoise baseFrequency="0.012 0.55" numOctaves=3 seed=7 stitchTiles=stitch`, `feColorMatrix` to warm light (255,230,190) with alpha from noise, then `feComponentTransfer` alpha table `0 0.04 0.08 0.08` so the peak alpha is 0.08 |
| 4 | Plank seams | `repeating-linear-gradient(180deg, transparent 0 238px, rgb(0 0 0 / 0.45) 238px 240px, rgb(255 220 170 / 0.04) 240px 241px)` (horizontal planks, 240 px pitch) |
| 5 | Base | wood-900 |

The inline SVG string is under 700 bytes. Contrast rows 47 to 50 assume candle 18 percent and grain 8 percent stacked.

### 3.2 Engraved lettering on dark panels (class `.engraved`)

Cinzel, brass-300, `text-shadow: 0 -1px 0 rgb(0 0 0 / 0.7), 0 1px 0 rgb(255 225 160 / 0.18)` (dark top edge, faint light lip below: reads as cut into the wood). No outer glow behind text (glow lowers contrast).

### 3.3 Brass rule

`height: 2px; background: linear-gradient(90deg, transparent, brass-500 20%, brass-300 50%, brass-500 80%, transparent)`.

### 3.4 Rivets and engraved border (brass plates 160 px or larger on both sides)

- Four rivets, 8 px circles, `radial-gradient(circle at 35% 30%, brass-200, brass-500 60%, brass-700)`, 10 px from each corner, `aria-hidden`.
- Engraved border: pseudo element inset 7 px, 1.5 px line `rgb(60 35 8 / 0.5)`, 1.5 px light line `rgb(255 240 200 / 0.4)` offset 1 px down, radius 14 px.
- Tiles under 160 px on a side: no rivets, border only.

---

## 4. Tiles

One `Tile` component, four tones, six states. Radius 18 px (14 px under 160 px). All tiles `min-width: 120px; min-height: 120px`. The `!` overrides to 64 px that exist today are removed.

### 4.1 Tones

| Tone | Face | Text | Border | Used for |
|---|---|---|---|---|
| `plaque` | `linear-gradient(180deg, rgb(255 230 190 / 0.06), transparent 40%), wood-700` | parchment | 2 px brass-500 | Replies, needs (alternate), history band |
| `brass` | `linear-gradient(180deg, brass-300 0%, brass-400 55%, brass-500 100%)`, plus top 18 percent white at 6 percent, bottom 20 percent black at 10 percent | wood-900, `text-shadow: 0 1px 0 rgb(255 240 200 / 0.6)` | none (inset bevel) | Keys, rail tiles, needs, Back, Speak |
| `lit` | `linear-gradient(180deg, brass-200, brass-300)` | wood-900 | none | Current page, highlighted glance quadrant, selected choice, Speak when ready |
| `danger` | `linear-gradient(180deg, #6a1a10, danger-bg)` | white | 3 px danger | Call for help |

Brass bevel: `box-shadow: inset 0 2px 0 rgb(255 245 210 / 0.55), inset 0 -3px 0 rgb(60 35 8 / 0.55), 0 6px 14px -6px rgb(0 0 0 / 0.8)`.
Plaque shadow: `inset 0 1px 0 rgb(255 235 200 / 0.08), inset 0 -2px 0 rgb(0 0 0 / 0.35), 0 6px 18px -8px rgb(0 0 0 / 0.8)`.

Replies use the plaque tone (long sentences read best as light on dark). Quick needs use the brass tone with a 56 px icon. Keys, rail and Back use brass.

### 4.2 States

| State | Visual | Reduced motion |
|---|---|---|
| Default | Tone above | same |
| Hovered (pointer or dwell target) | Ring: `0 0 0 3px wood-950, 0 0 0 8px glow, 0 0 40px 8px rgb(255 200 110 / 0.5)`; `transform: scale(1.02)`; `z-index: 2`; candle pool inside the face (`radial-gradient(circle at 50% 60%, rgb(255 200 110 / 0.22), transparent 65%)`) | Ring and pool stay, no scale, no transition |
| Scanned (switch scanning) | Hovered style with the outer ring at 10 px | same, no scale |
| Focused (keyboard) | `outline: 3px solid glow; outline-offset: 2px` plus `0 0 0 2px wood-950` inside | same |
| Chosen | Face switches to `lit` for 600 ms, ring expands from 8 to 30 px and fades (550 ms, ease-out) | Face switches to `lit` for 600 ms, no ring expansion |
| Current page | `lit` face, check badge (28 px wood-900 circle with a brass-200 tick, top right), `aria-current="page"` | same |
| Disabled | Face wood-700, text disabled token, dashed 2 px brass-700 border, no bevel, `aria-disabled` | same |

Dwell bar (bottom of the tile, 8 px, full width, `transform: scaleX(var(--dwell))`): plaque and danger use a glow to brass-200 gradient; brass and lit use wood-950. It is data and stays in reduced motion (R19.3).

Tile props (extends today's): `id`, `tone`, `label`, `lang`, `onSelect`, `current`, `disabled`, `pointerOnly` (renders without `data-tile-id`, so head gestures ignore it; used for caregiver tiles in glance mode), `icon`.

Hit area rule: the tile is the whole rectangle (no padding outside the button). Gaps between tiles are the density gap (8, 12 or 16 px) and are not targets.

---

## 5. Layout

### 5.1 Densities

| Density | When | Pad | Gap | Strip | History | Rail column | Message bar |
|---|---|---|---|---|---|---|---|
| roomy | height 740 or more (and not large) | 12 | 12 | 120 | 96 (3 lines) | 132 | 64 |
| compact | height 648 to 739 | 8 | 8 | 112 | 80 (2 lines) | 120 | 56 |
| large | width 1600 or more and height 1000 or more | 32 | 16 | 160 | 136 (3 lines) | 168 | 80 |

Supported minimum viewport: 1024 x 720 for widths under 1280; 1280 x 648 for wider. Below that, `WindowTooSmall` (R4.4). The 648 floor comes from the rail: 5 tiles of 120 plus 4 gaps of 8 plus 2 pads of 8 = 648. The 720 floor for 1024 wide comes from the 7 x 5 letter grid: 56 + 8 + (5 x 120 + 4 x 8) + 2 x 8 = 712.

Rail tile height is `(available height - 4 gaps) / 5`, never under 120.

### 5.2 Board geometry (computed)

| Viewport | Density | Rail (2 cols) | Content width | Strip / main / history | Reply tile | Need tile (3x3) | Rail tile |
|---|---|---|---|---|---|---|---|
| 1366 x 768 | roomy | 276 | 1054 | 120 / 504 / 96 | 521 x 246 | 343 x 160 | 132 x 139 |
| 1920 x 1080 | large | 352 | 1488 | 160 / 688 / 136 | 736 x 336 | 485 x 219 | 168 x 190 |
| 1024 x 768 | roomy | 276 | 712 | 120 / 504 / 96 | 350 x 246 | 229 x 160 | 132 x 139 |
| 1366 x 657 | compact | 248 | 1094 | 112 / 433 / 80 | 543 x 213 | 359 x 139 | 120 x 122 |
| 1024 x 720 | compact | 248 | 752 | 112 / 496 / 80 | 372 x 244 | 245 x 160 | 120 x 134 |

Vertical sum check at 1366 x 768: 12 + 120 + 12 + 504 + 12 + 96 + 12 = 768.

### 5.3 Board, 1366 x 768 (replies page, dwell mode)

```
|<12>|<------------- content 1054 ------------->|<12>|<--- rail 276 --->|<12>|
+-----------------------------------------------+----+----------+----------+
| THEY SAID  (eyebrow 16)        [chip: Smart   |    | Replies  | Mic      |
| "Do you want some tea?" (30)    replies]      |    |  (lit,   | Listening|
|  strip 120                                    |    |  check)  |          |
+-----------------------------------------------+    | 132x139  | 132x139  |
| +---------------------+ +---------------------+    +----------+----------+
| | Yes, please, with   | | No thanks, I am     |    | Needs    | Type     |
| | less sugar.         | | fine for now.       |    |          |          |
| |        521 x 246    | |                     |    +----------+----------+
| | suggested           | |                     |    | Spell    | Smart    |
| +---------------------+ +---------------------+    |          | replies  |
| | Maybe later, thank  | | Ask Asha to make it.|    |          |  On      |
| | you.                | |                     |    +----------+----------+
| | your words          | |                     |    | Say again| Full     |
| +---------------------+ +---------------------+    |          | screen   |
|        main 504                               |    +----------+----------+
+-----------------------------------------------+    | HELP     | Settings |
| They: Do you want some tea?   (history 96)    |    | (danger) |          |
| You: Good morning, Asha.                      |    |          |          |
| They: Good morning, Ravi.                     |    +----------+----------+
+-----------------------------------------------+
```

Rail Col A (speaker): Replies, Needs, Spell, Say again (Stop while speaking), Help. Col B (caregiver, same brass but its labels carry a small "caregiver" caption in the tooltip only): Mic, Type, Smart replies, Full screen, Settings. Help is bottom left, away from the reply area, large and red with an icon.

### 5.4 Board, 1920 x 1080 (large)

Same structure, scaled: pad 32, gap 16, strip 160, history 136, rail columns 168, tiles 168 x 190. Reply tiles 736 x 336 with `reply` 42 px. Needs tiles 485 x 219 with `need` 44 px.

```
+--------------------------------------------------------------------------------------------+
| THEY SAID                                          chip                |  Replies  |  Mic   |
| "Do you want some tea?"  (40 px)                                       +-----------+--------+
+--------------------------------------------------------------------------------------------+ Needs | Type
| +--------------------------------+ +--------------------------------+  +-----------+--------+
| | reply 1  736 x 336             | | reply 2                        |  | Spell | Smart replies
| +--------------------------------+ +--------------------------------+  +-----------+--------+
| | reply 3                        | | reply 4                        |  | Say again | Full screen
| +--------------------------------+ +--------------------------------+  +-----------+--------+
+--------------------------------------------------------------------------------------------+ HELP | Settings
| history (136, three lines at 26 px)                                                        |
+--------------------------------------------------------------------------------------------+
```

### 5.5 Board, 1024 x 768 tablet (roomy, 712 wide content)

```
|<12>|<--------- content 712 --------->|<12>|<-- rail 276 -->|<12>|
+--------------------------------------+    +----------+---------+
| THEY SAID                  [chip]    |    | Replies  | Mic     |
| "Do you want some tea?" (28, 2 lines)|    +----------+---------+
+--------------------------------------+    | Needs    | Type    |
| +----------------+ +---------------+ |    +----------+---------+
| | reply 1        | | reply 2       | |    | Spell    | Smart   |
| |  350 x 246     | |               | |    +----------+---------+
| +----------------+ +---------------+ |    | Say again| Full    |
| | reply 3        | | reply 4       | |    +----------+---------+
| +----------------+ +---------------+ |    | HELP     | Settings|
+--------------------------------------+    +----------+---------+
| history (3 lines, 20 px, one line each, ellipsis)  |
+--------------------------------------+
```

Reply text at S: 26 px, 350 x 246 tile, 4 lines of English or 6 lines of Hindi at 90 characters fit (section 2.3).

### 5.6 Letter board (full screen, no rail, no history)

Message bar on top, then the grid. Cells are `1fr` with a 120 px minimum, so they grow to fill the height. Predictions use the first row.

**Wide (width 1280 or more): 10 columns x 4 rows = 40 slots**

```
+-------------------------------------------------------------------------------+
| message bar (64): "I would like some wa|"   caret = solid 3 px glow bar        |
+-------------------------------------------------------------------------------+
| [ P1  (2 col) ][ P2  (2 col) ][ P3  (2 col) ][ P4  (2 col) ][Delete][ Back ]  |  row 1
| [ A ][ B ][ C ][ D ][ E ][ F ][ G ][ H ][ I ][ J ]                            |  row 2
| [ K ][ L ][ M ][ N ][ O ][ P ][ Q ][ R ][ S ][ T ]                            |  row 3
| [ U ][ V ][ W ][ X ][ Y ][ Z ][Space][ More ][   Speak (2 col)   ]            |  row 4
+-------------------------------------------------------------------------------+
```
Cell size: 1366 x 768 roomy: 123 x 158. 1366 x 657 compact: 128 x 138. 1920 x 1080 large: 171 x 218.

**Narrow (width under 1280): 7 columns x 5 rows = 35 slots**

```
| [P1][P2][P3][P4][Delete][Back][More]                    row 1
| [A][B][C][D][E][F][G]                                   row 2
| [H][I][J][K][L][M][N]                                   row 3
| [O][P][Q][R][S][T][U]                                   row 4
| [V][W][X][Y][Z][Space][Speak]                           row 5
```
Cell size: 1024 x 768 roomy: 133 x 124. 1024 x 720 compact: 137 x 122. Predictions are 133 px wide, `key-label` 22 px; words longer than 9 characters are truncated with an ellipsis and carry the full word in their accessible name.

More opens the symbols page (a 6 key page: `?`, `.`, `,`, `!`, Clear, Back, in the same grid with the rest left blank). In the wide layout More is also present, and opens the same symbols page, so the 10 x 4 and 7 x 5 layouts share one behaviour.

Speak: lit tone when the message is not empty, disabled tone when empty. Delete removes one letter; Clear is on the symbols page.

### 5.7 Glance mode
```
1366 x 768 roomy
+--------------------------------------------------------------------------------+
| THEY SAID  "Do you want some tea?"       [Mic][Type][Smart][Full][Settings]    |  122
+--------------------------------------------------------------------------------+
| +-----------------------------+      gap 120       +--------------------------+ |
| | quadrant TL  611 x 245      |                    | quadrant TR              | |
| +-----------------------------+   .  .  .  .  .    +--------------------------+ |
|                                 . ( rest here ) .                               |
| +-----------------------------+   .  .  .  .  .    +--------------------------+ |
| | quadrant BL                 |                    | quadrant BR  "More"      | |
| +-----------------------------+                    +--------------------------+ |
+--------------------------------------------------------------------------------+
```
Built and measured, with three changes from the first design:
- **The strip is 122 px tall at least** (120 for the caregiver tiles and 2 for the strip's border), so at compact density the strip is 122, not 112.
- **The rest area is an ellipse, 28 percent of the window wide and 28 percent high, centred on the window.** That is exactly where `GLANCE_NEUTRAL_RADIUS` (0.14 of the screen each way, in `src/input/gestures.ts`) makes the gesture select nothing, so the dashed line shows the real boundary. It overlaps the inner edges of the four quadrants, and it is transparent.
- **There is no highlighted quadrant and no "Return to the centre" caption.** The gesture in the engine is one hold (600 ms) on a quadrant, not the two step highlight and return that the first input-engine spec described. A held quadrant shows the normal hovered ring and progress bar, and the cursor ring. The engine is unchanged.

Quadrant text uses `reply` size plus 4 px. The five caregiver tiles are `pointerOnly`, so they have no `data-tile-id` and the glance gesture, which chooses whatever tile is under the pointer, cannot choose them. At S the partner text gets about 340 px, two lines.
### 5.8 Landing (first viewport)

```
1366 x 768                                                       (scrolls below)
+------------------------------------------------------------------------------+
| PLANCHETTE (display-md, engraved)                                            |
|                                                                              |
|  A FREE TALKING BOARD  (eyebrow)              +-----------------------------+|
|                                               |     the talking dial        ||
|  For everyone who can no longer               |     (SVG 520 x 520,         ||
|  speak.   (display-xl, 56 px, 3 lines)        |      brass letters ring,    ||
|                                               |      planchette)            ||
|  The Medium turns small head movements        |                             ||
|  and blinks into whole sentences, spoken      +-----------------------------+|
|  aloud. (body 22)                                                            |
|                                                                              |
|  For the speaker  - chooses with head or blinks                              |
|  For the partner  - sees the words, hears the reply                          |
|  For the caregiver - sets it up in minutes                                   |
|                                                                              |
|  +---------------------------------------+                                   |
|  |  START   (320 x 120, brass, 36 px)    |  Uses your camera. Video never    |
|  |  Uses your camera.                    |  leaves this device.              |
|  +---------------------------------------+                                   |
+------------------------------------------------------------------------------+
```
Vertical budget at 768: 24 pad, wordmark 40, 32 gap, eyebrow 20, 12, h1 3 x 62 = 186, 16, paragraph 3 x 33 = 99, 20, three role lines 3 x 32 = 96, 24, start 120, 24 pad = 733 (35 spare). At 1024 wide the dial moves under the text at 360 px and the first viewport keeps only the h1, one sentence, and the start button (the roles list moves below the fold). Below the fold: "The gap" (figure cards, only when `landingFacts.ts` has entries; each card shows the figure at `display-md` size, one sentence in `body`, and a source link below it), "How it works" (four step cards in a row), "Private by design" (one panel), footer with the "not a medical device" line. No second start button.

Source link: a brass plate link, at least 240 x 120, text "Source: <sourceLabel>" with an external arrow icon, `target="_blank"`, `rel="noopener noreferrer"`, focus ring as for tiles. Opening it is a user navigation to another site; the page itself makes no request to it (privacy.md is about requests the app makes).

### 5.9 Camera screens (all eight states share one frame)

```
1366 x 768
+------------------------------------------------------------------------------+
|                      The Medium needs your camera   (display-lg, 40)          |
|                                                                              |
|   +-----------+     The Medium watches small head movements so you can        |
|   |  camera   |     choose words. Nothing is recorded or sent. (body 22)       |
|   |  glyph    |                                                                |
|   | 160 px    |     [state card: icon, heading, cause, numbered steps]         |
|   +-----------+                                                                |
|                                                                              |
|   [   Allow camera / Try again  ] [ Use the mouse instead ] [   Back   ]      |
|        each 120 tall, 280 wide, 24 gap                                        |
+------------------------------------------------------------------------------+
```
State cards: intro (no card), asking (spinner ring, "Asking your browser... Choose Allow in the box at the top of this page."), denied (ember icon, steps), no-camera, in-use, unknown, loading (full screen: spinner ring 96 px, `display-md` message, caption "Everything loads from this site. Nothing is downloaded from elsewhere."), model-error (ember icon, "Face tracking could not start on this device", Try again + mouse).

Browser steps (denied): Chrome and Edge ("Click the camera icon at the right of the address bar. Choose Allow. Choose Try again."), Firefox ("Click the camera icon at the left of the address bar. Remove 'Blocked'. ..."), Safari ("Safari menu, Settings for This Website, Camera: Allow."), generic.

### 5.10 Calibration

Positioning step (1366 x 768):

```
+------------------------------------------------------------------------------+
|                    Camera positioning  (display-lg)                          |
|        +----------------------------+     Quality: [ Good ]  (text + icon)   |
|        |  mirrored preview 480 x 360|     "Move a little closer."  (body)     |
|        |  oval guide, dashed brass  |                                        |
|        +----------------------------+     [ Start calibration ] 320 x 120    |
|                                           [ Skip and use defaults ] 320 x 120|
+------------------------------------------------------------------------------+
```
Preview frame: 3 px brass-500 border, 18 px radius, a dim candle vignette. The quality text is also `aria-live="polite"`.

Dot step: full screen wood, no rail. Top: pips `[ (check) (check) (3) ( ) ( ) ]` (each pip 40 px, text "Dot 3 of 5" at `body` beside them), instruction line under the pips. The dot: 96 px, a glowing brass disc with a wood-950 pupil; around it the progress ring (radius 64, stroke 8 glow over a 12 px wood-950 underlay), fill from 12 o'clock. Dots sit at the engine's `CALIBRATION_DOT_INSET` positions. Face lost: dot at 45 percent opacity, ring cleared, status banner "I can't see your face. Please look at the screen." (partner size, on wood-950 panel, ember border).

Summary:

```
+------------------------------------------------------------------------------+
|  (check badge 64)  Calibrated   (display-lg)                                 |
|  Ready. The board will follow your head comfortably.  (body, verdict)        |
|  +-------------------------+   Yaw range   -12.4 deg to 11.8 deg             |
|  | five point diagram      |   Pitch range  -7.1 deg to  8.0 deg             |
|  | (rect + 5 brass dots)   |   Long blink hold  520 ms                       |
|  +-------------------------+   Closed threshold  0.52                        |
|  [ Accept and start ] 320 x 120   [ Redo ] 240 x 120                         |
+------------------------------------------------------------------------------+
```
Not usable: verdict "The movement was too small to steer with. Turn a little further toward each dot." (alert, ember on wood-950 panel), Accept disabled, Redo first and lit.

### 5.11 Settings dialog

Full viewport dialog on `.wood` with a scrim at `rgb(10 5 2 / 0.72)` behind it (visible only as a margin of 12 px at roomy).

```
+------------------------------------------------------------------------------+
| Settings (display-lg)   For the caregiver. Saved on this device.   [  Done  ]|  sticky 120
+------------------------------------------------------------------------------+
| HOW TO CHOOSE  (eyebrow + brass rule)                                        |
| +--------------------------------------------------------------------------+ |
| | (o) Dwell            Hold the planchette on a tile.                  120 | |
| +--------------------------------------------------------------------------+ |
| | ( ) Long blink       Close both eyes a little longer than a blink.       | |
| ... Glance, Switch scanning                                                  |
| Dwell time          [ - ] ======o======== [ + ]   1.0 s                      |
| Scanning speed      [ - ] ====o========== [ + ]   1.5 s per tile             |
| Soft chime          [ Off |====o On ]  (switch row, 120 tall)               |
| VOICE ...  EMERGENCY SIGNAL ...  ABOUT THE SPEAKER ... CAMERA ... LEAVE      |
+------------------------------------------------------------------------------+
```
Content column max width 880 px, centred. Controls:
- Choice card: full width, min 120 tall, 2 px brass-500 border, selected = `lit` face with a filled radio disc and the word "Selected" (not colour only).
- Switch row: full width, min 120 tall, label and hint left, switch right (88 x 48 track, 36 px knob, text "On" or "Off" inside the row at `body`), `role="switch"`, `aria-checked`. On: calm track, wood-900 knob. Off: wood-600 track with a 2 px brass-500 outline.
- Stepper slider: `[ - ]` and `[ + ]` 120 x 120 brass plates, track a native `input[type=range]` with `height: 120px` hit area and a 14 px visible rail, 40 px thumb; value text at `body` bold.
- Voice: `[ Previous ] name [ Next ]` and a "Test voice" brass plate (240 x 120). When no voice exists for the language, an ember line on a wood-950 panel.
- Language: two choice cards, "English" and "हिन्दी".
- Emergency: three choice cards and "Test the alarm sound" (brass, 320 x 120).
- About the speaker: four text fields (min 64 px), labels `body` bold, hints `caption`.
- Camera: "Calibrate again" (320 x 120), switch row "Show tracking numbers" (also the D key).
- Leave: "Stop the camera and go back to the start" (full width brass, 120).
Vertical scroll inside the dialog body only (`overflow-y: auto`, `tabindex=0`, `overflow-x: hidden`).

### 5.12 Emergency alert (full screen)

```
+------------------------------------------------------------------------------+
|                          (warning triangle 120 px, white)                    |
|                       HELP NEEDED   (Cinzel 700, 104 px)                     |
|     The person using The Medium has asked for help. Please go to them now.   |
|                                       (partner, 30 px, white)                |
|              +----------------------------------------------+                |
|              |  I'm here. Stop the alarm.  (white face,      |  600 x 160     |
|              |  alarm-a text, 4 px white outline)            |                |
|              +----------------------------------------------+                |
+------------------------------------------------------------------------------+
```
Background alarm-a to alarm-b, 2 s ease-in-out. Reduced motion: alarm-a static. The alarm tone and speech come from the engine and `speak`, unchanged.

### 5.13 Window too small

Wood background, `display-lg` "Make this window larger", body "The Medium needs a window at least 1024 by 720. Press F11 or choose Full screen.", one "Full screen" brass plate (320 x 120). No board is rendered.

---

## 6. Planchette cursor

| Property | Roomy and compact | Large |
|---|---|---|
| Body | 92 x 108, heart shaped, wood gradient `#6b4524 to #3a2312`, 2.5 px brass-400 stroke | 120 x 140 (scale 1.3) |
| Hotspot (glass window centre) | (46, 56) | (60, 73) |
| Glass window | r 17, wood-950 fill, brass-500 3 px stroke, glass radial highlight | r 22 |
| Halo | r 52, glow at 45 percent to 0, slow pulse (section 7) | r 68 |
| Progress ring | r 30, 6 px glow stroke over a 10 px wood-950 underlay, 12 o'clock start, clockwise, round caps | r 39, 8 px over 13 px |
| Emergency ring | r 40, 6 px danger over 10 px wood-950 | r 52 |
| Frozen (face lost) | 45 percent opacity, two brass-200 pause bars in the window (wood-950 bars would vanish on the dark glass) | same |
| Drop shadow | `0 10px 18px rgb(0 0 0 / 0.65)` | same |

The progress ring is visible from the first frame of progress (at progress 0 it is not drawn). In long blink mode the same ring fills while the eyes are held closed. The ring and the tile bar come from the same `progress` value.

---

## 7. Motion table

Every visual animation in the app. All of them are gone or static under `prefers-reduced-motion: reduce`. Nothing flashes more than 3 times a second. Repeating animations swing opacity by 8 percent or less (one-shot entrances fade from 0 to 1 once). The alarm pulse (row 21) changes background colour, not opacity.

| # | Animation | Where | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|
| 1 | Candle pulse (opacity 0.92 to 1) | Hero dial glow, planchette halo, strip chip dot | 6000 ms, infinite | ease-in-out | Static at opacity 1 |
| 2 | Entrance rise (opacity 0 to 1, translateY 8 px to 0) | Screen change, dialog panels | 400 ms | ease-out | Instant, no motion |
| 3 | Tile hover transition (transform, box-shadow, border-color) | Every tile | 200 ms | ease-out | `transition: none`; ring still shown, no scale |
| 4 | Selection flash (ring grows 8 to 30 px, fades) | Chosen tile | 550 ms | ease-out | No ring growth; `lit` face for 600 ms |
| 5 | Reply swap (crossfade) | Reply grid when new replies arrive | 200 ms | ease-in-out | Instant swap |
| 6 | Thinking ribbon shimmer | A thin bar in the gap above the reply grid, and the words in the strip | 1600 ms, infinite | linear | Static ribbon with text |
| 7 | Speaking bars (three bars, height 30 to 100 percent, 120 ms stagger) | Strip while speaking | 1000 ms, infinite | ease-in-out | Static bars at 60 percent plus the word "Speaking" |
| 8 | Loading ring rotation | Loading screen, asking state | 1200 ms, infinite | linear | Static ring with a gap, status text |
| 9 | Face lost banner enter (opacity) | Banner | 250 ms | ease-out | Instant |
| 10 | Face lost dot pulse | Banner dot | 2000 ms, infinite | ease-in-out | Static |
| 11 | Mic live dot pulse | Mic tile | 2000 ms, infinite | ease-in-out | Static calm dot |
| 12 | Cursor opacity when frozen | The Medium | 200 ms | ease-out | Instant |
| 13 | Cursor movement | The Medium | per frame, input filtered | One Euro filter | **Unchanged** (input filtering) |
| 14 | Selection progress ring and tile bar | The Medium, tile | per frame, from engine | none | **Unchanged** (data) |
| 15 | Calibration dot enter (scale 0.8 to 1, opacity) | Each dot | 300 ms | ease-out | Instant |
| 16 | Calibration dot halo breathe (scale 1 to 1.08) | Current dot | 2400 ms, infinite | ease-in-out | Static |
| 17 | Hero planchette spells HELLO: 1 s pause, then glides to each letter (500 ms, eased curve) and dwells on it (600 ms, dwell ring fills) | Landing dial | one play: 1 s pause + 5 x (500 ms glide + 600 ms dwell) + 500 ms return, about 6.9 s; plays once, again 6 s after the first play rests, then stops for good; a Replay button plays it again | cubic-bezier(0.45, 0, 0.2, 1) for the glide; dwell ring is data, not animation (row 14) | The Medium rests on O, word line already reads HELLO, no timers started |
| 18 | Hero letter highlight (size, glow) and confirmed letter glow (brass-200) as each one joins the word line | Landing dial | 300 ms | ease-out | Instant: letters and the word line show their final state |
| 19 | Settings dialog enter (translateY 16 px, opacity) | Settings | 250 ms | ease-out | Instant |
| 20 | Caret blink (scaleY 1 to 0.15, no opacity change) | Message bar | 1060 ms, infinite | steps(2, jump-none) | Solid caret |
| 21 | Emergency background pulse alarm-a to alarm-b | Emergency overlay | 2000 ms, infinite (0.5 Hz) | ease-in-out | Static alarm-a |
| 22 | Background ambient breathe (candle pool opacity 0.92 to 1) | `.wood` pseudo layer | 8000 ms, infinite | ease-in-out | Static |
| 23 | Switch scan highlight moves | Scanned tile | none (state change each `scanMs`) | none | Same (it is a state, not animation) |

Reduced motion implementation: one block at the end of `theme.css`: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }` followed by the explicit static replacements in the right column (for example `.alarm-bg { background: alarm-a }`). Pointer rows 13 and 14 do not use CSS animation or transition, so the block does not touch them (the opacity transition in row 12 is the only transition on the cursor and is covered).

---

## 8. Screens and states (the gallery)

Dev-only `/gallery?state=<id>&w=<n>&h=<n>` (default: fills the window). Each state renders with fixed fake data and a fake engine, no camera. Production builds exclude it (`import.meta.env.DEV` guard with a dynamic import, so Rollup drops the chunk).

| Group | State ids |
|---|---|
| Landing | `landing`, `landing-scrolled` |
| Camera | `camera-intro`, `camera-asking`, `camera-denied-chrome`, `camera-denied-firefox`, `camera-denied-safari`, `camera-no-camera`, `camera-in-use`, `camera-unknown`, `loading-model`, `model-error` |
| Calibration | `cal-position-no-face`, `cal-position-too-dark`, `cal-position-close`, `cal-position-good`, `cal-dot-1`, `cal-dot-3-holding`, `cal-dot-hint`, `cal-dot-face-lost`, `cal-summary-ready`, `cal-summary-unusable` |
| Board replies | `board-empty`, `board-heard`, `board-interim`, `board-long-heard`, `board-thinking`, `board-ai-replies`, `board-offline-off`, `board-offline-network`, `board-offline-failed`, `board-hindi` |
| Board other pages | `board-needs`, `board-needs-hindi`, `board-spell-empty`, `board-spell-typing`, `board-spell-more` |
| Modes | `board-glance`, `board-scanning`, `board-mouse` |
| Status | `board-speaking`, `board-speaking-failed`, `board-face-lost`, `board-camera-stopped`, `board-mic-unsupported`, `board-history-full` |
| Dialogs | `type-dialog`, `settings-choose`, `settings-voice`, `settings-replies`, `settings-emergency`, `settings-speaker`, `settings-camera`, `settings-storage-blocked` |
| Emergency | `emergency-en`, `emergency-hi` |
| Errors | `error-boundary`, `window-too-small` |
| Debug | `board-debug` |

---

## 9. Components and files

New or changed (paths follow structure.md; the "Keep structure in sync" hook updates structure.md, and the "Broken" list there is rewritten when tasks 8 to 12 land).

| File | Change |
|---|---|
| `src/app/theme.css` | Tokens, `.wood`, `.plaque`, `.brass`, `.lit`, `.engraved`, motion keyframes, reduced motion block. Legacy tokens removed |
| `src/app/density.ts` | `densityFor(width, height)`, `useDensity()`, CSS variables on the root |
| `src/app/WindowTooSmall.tsx` | R4.4 screen |
| `src/app/Gallery.tsx` | Dev-only gallery (R25) |
| `src/app/Landing.tsx` | Single start button, first viewport layout, below the fold sections |
| `src/app/ErrorBoundary.tsx` | Restyle |
| `src/app/App.tsx` | Screens, density, profile hydration gate, preview source, no direct engine pose plumbing |
| `src/board/Tile.tsx` | Tones, states, `pointerOnly`, icon, no 64 px overrides |
| `src/board/icons.tsx` | 24 line icons as inline SVG (needs, rail, status) |
| `src/board/Strip.tsx` | Partner words, chip, speaking state, interim, errors |
| `src/board/Rail.tsx` | Ten tiles |
| `src/board/HistoryStrip.tsx` | R13.4 |
| `src/board/Replies.tsx`, `Needs.tsx` | Pages |
| `src/board/Spell.tsx`, `spellLayout.ts` | Full screen letter board, pure layout function |
| `src/board/Glance.tsx` | R12 |
| `src/board/TypeDialog.tsx` | R8.5 |
| `src/board/useGridNav.ts` | Arrow key focus by geometry (R20.2) |
| `src/board/replyFont.ts`, `replySource.ts` | Pure helpers (R9) |
| `src/board/Board.tsx` | Composition only |
| `src/board/PlanchetteCursor.tsx` | Section 6 |
| `src/board/FaceLostBanner.tsx`, `EmergencyOverlay.tsx`, `DebugOverlay.tsx`, `LoadingScreen.tsx` | Split out of `Overlays.tsx` (deleted) |
| `src/onboarding/CameraPermission.tsx`, `browserSteps.ts` | Eight states, browser steps |
| `src/onboarding/CalibrationFlow.tsx` | Takes `CalibrationSource`, no canvas, new visuals |
| `src/settings/SettingsPanel.tsx`, `controls.tsx` | Dialog, 120 px controls (`ChoiceCard`, `SwitchRow`, `StepSlider`, `StepPicker`) |
| `src/settings/store.ts` | Hooks over the profile store |
| `src/input/calibrationSource.ts`, `brightness.ts` | R22 |
| `src/input/debugSnapshot.ts`, `useDebug.ts` | R23 |
| `src/profile/profile.ts`, `profileStore.ts`, `migrate.ts`, `settingsSchema.ts` | R24 |
| `index.html` | Preload two fonts, `theme-color` unchanged |
| `playwright.config.ts` | `webServer`, three projects for sizes plus compact |

What changes from today (so the reviewer can see the delta): the header row of small pills becomes tiles in the rail; the three page tabs and Say again and Help move from a single column to the left column of the rail; `text-parchment/NN` colours become tokens; fixed 64 px key and nav tiles become 120 px or larger; the spell page loses the rail; inline styles in the onboarding screens are replaced with the shared classes; the long landing page becomes a one screen hero with a single start button and sections below.

---

## 10. Architecture fixes

### 10.1 Calibration preview and brightness (R22)

```
engine (src/input)                                CalibrationFlow (src/onboarding)
------------------                                ---------------------------------
private video element          createCalibrationSource(engine)
brightness sampler (32x24)  ---------------------> getPose()
  runs only while subscribed                        getBlinks()
face tracking                                       getPositioning() -> {faceLost, faceWidthFraction, brightness, hint}
                                                    attachPreview(videoEl) -> detach()
```

```typescript
interface PositioningSnapshot {
  faceLost: boolean
  faceWidthFraction: number   // 0 to 1
  brightness: number          // 0 to 1, mean luma
  hint: string                // from computePositioningHint (the existing wording, including the ready message)
}
interface CalibrationSource {
  getPose(): PoseSample & { faceLost: boolean }
  getBlinks(): { blinkLeft: number; blinkRight: number }
  getPositioning(): PositioningSnapshot
  /** Sets the live stream on the given element. Returns a function that detaches it. */
  attachPreview(target: HTMLVideoElement): () => void
}
```

- `src/input/brightness.ts` exports `measureBrightness(pixels: Uint8ClampedArray): number` (pure, Rec.601) and a `BrightnessSampler` that owns the 32 x 24 canvas, samples at most 4 times a second, and starts and stops with the first and last subscriber.
- `attachPreview` sets `target.srcObject` to the engine's stream, calls `play()`, and the returned function clears it. The component never sees the engine's own video element. `getVideoElement` becomes private.
- `CalibrationFlow` renders `<video ref>` and calls `attachPreview(ref.current)` in an effect. It calls `getPositioning()` once per frame for the hint (the rAF loop stays in the component, the pixel work is not).
- Existing `PoseSource` and `FaceInfo` types are replaced by `CalibrationSource`. `App.tsx` builds it once with `createCalibrationSource(engine)` instead of the `useMemo` block.

### 10.2 Debug snapshot (R23)

```typescript
interface DebugSnapshot {
  source: 'camera' | 'mouse' | 'none'
  delegate: 'GPU' | 'CPU' | '-'
  fps: number                 // integer
  fpsLow: boolean             // under 24 for more than 2 s
  mode: GestureMode
  yaw: string                 // '-3.2' or '-'
  pitch: string
  blinkLeft: string           // '0.04'
  blinkRight: string
  face: 'ok' | 'lost' | '-'
  hoveredTileId: string
  calibrated: 'yes' | 'defaults'
}
```
- `buildDebugSnapshot(engineSnapshot, frame, lowFpsState)` is pure and lives in `src/input/debugSnapshot.ts`. It is the only code that reads `EngineFrame.raw`.
- `useDebugSnapshot(enabled)` subscribes to `engine.onFrame` only while `enabled`, throttled to 5 per second, returns `null` when disabled.
- `DebugOverlay` (in `src/board`) renders rows from the snapshot. It mounts only when `settings.debug` is true, so when off there is no element, no subscription and no formatting. Position: fixed, left 12, bottom 12, two columns of rows, mono 14 px, wood-950 panel, brass-500 border. It does not intercept pointer events and is excluded from the 120 px check (not a target).
- The D key handler stays in `App.tsx` and flips `settings.debug`.

### 10.3 Profile as the single source (R24)

Record in IndexedDB database `planchette`, store `profile`, key `speaker`, database version 2:

```typescript
interface SpeakerProfile {
  version: 2
  // speaker data (the only definition)
  name: string
  language: 'en' | 'hi'
  people: string[]
  likes: string[]
  usualPhrases: string[]
  // learned and device data
  calibration: CalibrationData | null
  usage: Record<string, number>          // phrase id -> times chosen
  settings: DeviceSettings               // today's Settings without `language`
  // migration bookkeeping
  migratedFromLocalStorage: boolean
  legacyKeysCleared: boolean
}
```
`DeviceSettings` is today's `Settings` minus `language` (mode, dwellMs, scanMs, voiceURI, speechRate, cloudSuggestions, listening, emergencyTrigger, chime, debug). `src/settings/store.ts` keeps `useSettings()` returning the old `Settings` shape (with `language` filled from the profile) so `voice` and `suggest` modules need no change beyond importing the `Language` type from `profile`.

Modules:
- `settingsSchema.ts`: the validators now in `settings/store.ts` (`parseSettings`, `parseSpeaker`, clamps), moved unchanged, plus `parseProfile(raw)` that fills every missing or invalid field with its default.
- `profile.ts`: `openDB` (version 2, `onupgradeneeded` keeps the existing store), `loadProfile`, `saveProfile`, `loadCalibration`, `saveCalibration` (now go through the store, not directly to IndexedDB).
- `profileStore.ts`: in memory store with `get`, `update(patch)`, `subscribe`, `hydrate()`, and the debounced writer (250 ms, flush on `visibilitychange` hidden and `pagehide`, single in-flight write, a write that arrives during a write is queued). Fallback when IndexedDB throws: `localStorage['planchette:profile:v2']`.
- `migrate.ts`: pure `migrate(stored: unknown, legacy: LegacyKeys): SpeakerProfile`.

Migration rules. `migrate(stored, legacy)` is pure and never deletes. The store does the deleting.
1. `stored` null: start from defaults. A record that already has `migratedFromLocalStorage: true` is parsed and returned unchanged, so stale legacy entries never overwrite later edits and running twice gives the same profile.
2. `stored` without a version is a v1 record `{ name, language, calibration, usualPhrases }`: keep `calibration`, `language`, `name`, `usualPhrases`.
3. Otherwise read the legacy keys. Valid fields win over defaults and over v1 fields that nothing used (`name`, `usualPhrases`): `settings` from `planchette:settings:v1` (including `language`), `name`, `people`, `likes`, `phrases` from `planchette:speaker:v1` (comma or newline lists to arrays with `listOf`), `usage` from `planchette:usage:v1` (numbers only, the larger count wins). If both v1 `usualPhrases` and legacy `phrases` exist, the union is kept, legacy first, no duplicates. Saved lists are limited to 100 items of 2000 characters, the old field limit, so a migration never trims what somebody typed. The server shortens what it receives on its own.
4. Corrupt JSON or wrong types fall back per field, never all or nothing. An entry that cannot be parsed is reported as unreadable and is never deleted.

Deleting the legacy keys (`profileStore.hydrate`), in the same start that migrated them:
1. While readable legacy entries are waiting, the in memory profile keeps `migratedFromLocalStorage: false`.
2. Write that profile to storage, then read it back and compare it to what was written (keys sorted, each field validated). Both steps must succeed.
3. Only then remove the readable legacy keys, one at a time, and set `migratedFromLocalStorage: true`. `legacyKeysCleared` becomes true only when every key was removed and none was unreadable.
4. If the write fails, the read back fails, is empty, or differs, or a key cannot be removed: keep the legacy keys (all of them on a failed write or read back), log a warning, and leave the profile unmarked. The next start migrates again from the untouched keys. The person's values stay in the running app either way.
5. A profile already marked as migrated never deletes legacy keys, because it cannot prove that the values it holds came from them.
6. When there is nothing readable to move (a new install), the profile is marked migrated and cleaned at once. When an earlier start removed the keys but did not save the flag, the flag is saved.
Startup (`main.tsx`): `await Promise.race([profileStore.hydrate(), timeout(1500)])` before rendering `<App/>`. On timeout the app renders with defaults and `hydrate()` continues; when it resolves, values the user has not edited in the meantime are applied.

Consumers: `settings/store.ts` (`useSettings`, `updateSettings`, `useSpeaker`, `updateSpeaker`), `useConversation` (usage), `CalibrationFlow` and `App` (calibration), `SettingsPanel` (drafts for the list fields: it keeps the text the caregiver is typing locally, and commits the parsed lists 300 ms after typing stops and on blur, so a trailing comma or newline is never eaten).

`structure.md` rule: no file outside `src/profile` uses `localStorage` or `indexedDB`.

---

## 11. Accessibility details

- **Landmarks**: `header` (wordmark, hidden on board), `main` (page area), `region` labelled "What they said" (strip), `nav` labelled "Board pages" (rail col A) and a `region` labelled "Caregiver controls" (rail col B), list labelled "Recent conversation" (history).
- **Live regions** (one `role="status"` container, polite): partner words, "Chosen: ...", "New replies", offline chip text, face lost banner (its own `role="status"`), calibration quality. Emergency is `role="alertdialog"`.
- **Names**: tile name is its visible text. Icon-only fragments are `aria-hidden`. Predictions with a truncated word keep `aria-label` = the full word. Smart replies and Mic tiles use `aria-pressed` with the state in the name (R8.8).
- **Keyboard**: Tab order follows reading order (strip controls, page area, rail col A, col B). Arrow keys move focus to the nearest tile in that direction by `getBoundingClientRect` (`useGridNav`, roving). Enter and click activate. Space is handled by the engine when head tracking or scanning is active and focus is not on a tile; when a tile has focus, the button handles Space and the engine ignores that keydown (test in task 29).
- **Focus**: visible ring (section 4.2). Dialogs trap focus and return it to the opener. The emergency stop button takes focus.
- **Zoom**: layouts use px tokens by density, so browser zoom to 200 percent shrinks the viewport below the minimum and shows `WindowTooSmall` with the full screen button. This is intentional: a broken half scrolled board is worse. Landing and settings reflow normally at 200 percent.
- **Screen reader pass**: NVDA or Narrator on landing, camera denied, board, settings, emergency. Findings recorded in the PR.

---

## 12. Open questions and risks

1. **Minimum window.** A 1366 x 768 laptop in a normal Chrome window has about 657 px of height. The compact density supports that, and the 648 floor is the hard minimum. If your judges use smaller windows, the fallback is the `WindowTooSmall` screen with F11, not a scrolling board.
2. **Text fields and the 120 px rule.** Accessibility.md says every selectable target. This design treats the five text fields as keyboard-only and gives them 64 px. Say if they must be 120.
3. **New dev dependencies.** `@testing-library/react`, `@testing-library/user-event` (component tests), `fake-indexeddb` (profile tests), `@axe-core/playwright` (accessibility checks). None ship to users. Say if you want a different approach.
4. **Landing statistics (decided).** The figures stay on the page, each with a visible source link (R5.5). Figures and URLs come from the product owner before task 27. Until then the code holds none: figures live in one data file, `src/app/landingFacts.ts` (an array of `{ id, text, sourceLabel, sourceUrl }`, empty for now), and the page renders only entries that have a `sourceUrl`.
5. **Stop tile.** "Stop" replacing "Say again" while speaking is new behaviour (there is no stop control today). It reuses `stopSpeaking`.
6. **Glance caregiver tiles.** `pointerOnly` assumes the glance gesture selects by quadrant, not by hovered `data-tile-id`. Task 18 verifies this in `gestures.ts` before relying on it; if it fails, the engine gets a one line filter and a unit test.
7. **Spell page hides the partner's words.** Needed for space. The Back key returns to replies.
8. **Full history.** The board shows the last three turns only. A full history view is out of scope.
9. **Performance.** The grain tile is an SVG filter rasterised once per background tile size. If it costs more than 4 ms on first paint on a low end laptop (measured in task 3), replace it with the gradient layers only. The hover glow uses box-shadow on one tile at a time. Measured in task 3 (Chromium headless, CPU throttled 4x, landing page, 1366 x 768, five forced repaints, two runs each): Paint events averaged 3.5 to 3.7 ms with the grain layer and 3.2 to 3.4 ms without it (about 0.3 ms extra, under the 4 ms limit); total raster time was 3.1 to 3.5 s with and 3.1 to 3.2 s without, a difference inside run to run noise. The grain layer stays.
10. **Cursor over the strip.** Strip text is not a target, so dwell there does nothing. This is intended.
11. **Hindi in 120 px keys.** Predictions in Hindi may be wider than 133 px at S; they truncate with an ellipsis and an accessible full word.

---

## 13. Test strategy

| Layer | Tool | Covers |
|---|---|---|
| Pure logic | Vitest | `densityFor`, `replyFontStep`, `replySourceChip`, `spellLayout`, `stepsForBrowser`, `measureBrightness`, `buildDebugSnapshot`, `migrate`, `parseProfile`, contrast table, motion block |
| Stores and hooks | Vitest, fake timers, `fake-indexeddb` | profile store, writer, hydration race, `useConversation`, `useDebugSnapshot` |
| Components | Vitest, jsdom, Testing Library | Tile states, strip, rail, replies, needs, spell, glance, camera states, calibration, settings controls, emergency, banners |
| Boundaries | Vitest reading source files | no pixel access, no `localStorage` or `indexedDB`, no `.raw`, no `fetch`, no remote URLs, no opacity text colours, no use of the trademark named in theme.md |
| Layout and a11y | Playwright over `/gallery` | no overflow, target sizes, fonts, network origins, motion, axe, keyboard script, screenshots |
| Integration | Playwright against the real app (mouse path) | landing to board, speak, settings, emergency, legacy key migration |

Playwright sizes: 1366x768, 1920x1080, 1024x768 (required) and 1366x657, 1024x720 (compact). Camera dependent flows (real calibration) are exercised with the recorded face video through Chromium's fake device flags once `tests/e2e/fixtures/face.y4m` exists; until then calibration is covered by the gallery and component tests with a fake `CalibrationSource`.

---

## 14. Changes made while building the board (tasks 13 to 20)

Where the first design did not hold up once it was built, the code follows this list and the sections above were corrected to match.

| # | First design | Built | Why |
|---|---|---|---|
| 1 | Glance: highlight a quadrant, then "Return to the centre to choose" | One hold on a quadrant, as the engine already does | `createGlanceGesture` selects on a 600 ms hold. The two step version came from the first input-engine spec and was never built. The engine is out of scope for this section. |
| 2 | Glance rest area a 96 px circle | A dashed ellipse, 28 percent of the window each way | The gesture's neutral area is an ellipse in screen fractions. The circle showed the wrong boundary. |
| 3 | Glance strip 120 px (112 compact) | 122 px at least | Tiles of 120 px do not fit a 120 px strip that has a 1 px border each side. |
| 4 | The Medium hidden for the mouse path | The Medium shown, native cursor hidden | A mouse chooses by dwell on the board. Without the ring the person cannot see a choice coming. It is also what a judge sees on the mouse path. |
| 5 | Quick needs show the whole sentence | One or two words and an icon; the sentence is spoken and is in the accessible name | "Please wait, I am still answering." at 32 px needs three lines, and an icon above it, in a 139 px tile. A word per tile reads from a bed. |
| 6 | Mic tile shows "Listening", "Not listening", "Paused while speaking", "Mic not available here" | Short word on the tile (Listening, Off, Paused, No mic); full sentence in the name | The long forms wrap to four lines in a 120 px tile. |
| 7 | "Finding replies" ribbon along the top edge of the reply grid | A thin shimmering bar in the gap above the grid, and the words in the strip | A ribbon over the grid covers the first line of text of the top replies, or moves the tiles when it appears. |
| 8 | Pause bars in the cursor window in wood-950 | brass-200 | The window is dark. wood-950 bars are invisible. |
| 9 | Speaking bars 900 ms | 1000 ms | A repeating animation must be 1000 ms or slower (task 4). |
| 10 | Full screen, Mic and the other caregiver controls in a header | Ten tile rail, five of them caregiver tiles | The 120 px rule applies to them too. |
| 11 | `speak()` resolves with nothing | `speak()` resolves `spoken`, `cancelled`, `unsupported` or `failed` | The strip has to know when to keep the sentence on screen (R13.3). Callers that ignore the result are unchanged. |
| 12 | `useFocusTrap` noted the opener when its effect ran | Notes it while rendering | The autofocused field has taken focus by the time the effect runs, so focus went to a removed element. Found by the dialog test. |
| 13 | Icons: 24 | 25 | A Stop icon for the Stop tile. |

### Review fixes after the section C screenshots

| # | First build | Now | Why |
|---|---|---|---|
| 14 | While speaking the whole reply grid dims to 60 percent, so the spoken reply (lit brass, text forced to parchment) was pale on pale | Only the other tiles dim. The spoken reply is the `lit` tone with wood-900 text (about 13:1), full opacity, and three speaking bars in its top right corner. Quick needs do the same. | The spoken reply must be the most prominent tile. `theme.test.ts` pins the contrast and that the spoken tile is never dimmed. |
| 15 | Cursor window filled with wood-950 | A clear lens: no fill, a 2.6 px brass rim with a thin wood-950 outline, a faint glass tint (at most 14 percent) and a small highlight arc | The target under the hotspot has to stay readable. The progress ring keeps its wood-950 underlay, so it reads over brass and wood. |
| 16 | Empty prediction slots drawn as dashed outlines | `predictWords` always returns four words: matches first (the speaker's words, then common words), then the speaker's other words, then common words | An empty slot looks broken. After a space it gives four likely next words. |
| 17 | Replies top left aligned with a "suggested" line under the text | Text centred vertically (still left aligned, R9.1), size by length (section 2.3), the source note a small chip in the bottom right corner | Half of each tile was empty. The source note is required by R9.1, so it stays, as a chip. |
| 18 | A tile under a resting pointer selected again when a dialog closed | After any `aria-modal` dialog closes, the tile under the pointer cannot select until the pointer has left it and come back, or 1.5 s after it left | Engine rule, `OVERLAY_LOCK_RELEASE_MS`. Clicks, Space and the other tiles are unaffected. |