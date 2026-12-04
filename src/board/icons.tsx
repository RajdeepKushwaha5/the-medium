import type { ReactNode } from 'react'

/**
 * Line icons for the board (board-ui design.md section 9). Drawn on a 24 px grid with a 2 px
 * stroke in `currentColor`, so they take the colour of the text beside them.
 * Every icon is decorative: it is hidden from assistive technology and the control that holds it
 * always carries a text name (R10.2).
 */
export const ICON_NAMES = [
  'pain',
  'water',
  'toilet',
  'move',
  'hot',
  'cold',
  'yes',
  'no',
  'wait',
  'replies',
  'needs',
  'spell',
  'again',
  'help',
  'mic',
  'mic-off',
  'type',
  'cloud',
  'cloud-off',
  'fullscreen',
  'settings',
  'check',
  'pause',
  'warning',
  'stop',
] as const

export type IconName = (typeof ICON_NAMES)[number]

const SHAPES: Record<IconName, ReactNode> = {
  pain: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
    </>
  ),
  water: <path d="M12 3C12 3 6 10 6 14a6 6 0 0 0 12 0c0-4-6-11-6-11z" />,
  toilet: <path d="M7 3h10v5H7zM5 8h14c0 6-3 9-7 9s-7-3-7-9zM9 21h6M12 17v4" />,
  move: <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />,
  hot: <path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v7" />,
  cold: <path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7M9 4l3 2 3-2M9 20l3-2 3 2" />,
  yes: <path d="M5 12l5 5L20 7" />,
  no: <path d="M6 6l12 12M18 6L6 18" />,
  wait: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  replies: <path d="M4 4h16v12H9l-5 4V4z" />,
  needs: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  spell: <path d="M5 20L12 4l7 16M8 14h8" />,
  again: <path d="M4 12a8 8 0 0 1 14-5M20 4v5h-5M20 12a8 8 0 0 1-14 5M4 20v-5h5" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5v.5" />
    </>
  ),
  mic: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />,
  'mic-off': <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18" />,
  type: <path d="M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10" />,
  cloud: <path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9H7z" />,
  'cloud-off': <path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9H7zM3 3l18 18" />,
  fullscreen: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  check: <path d="M5 12l5 5L20 7" />,
  pause: <path d="M8 5v14M16 5v14" />,
  warning: <path d="M12 3l10 18H2zM12 10v5M12 18v.5" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="1.5" />,
}

interface IconProps {
  name: IconName
  /** Width and height in px. 24 by default; quick needs use 56. */
  size?: number
  className?: string
}

export function Icon({ name, size = 24, className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-icon={name}
      className={className}
    >
      {SHAPES[name]}
    </svg>
  )
}
