import type { ReactNode } from 'react'

export interface SareeIconProps {
  size?: number
  className?: string
}

function Svg({ size = 18, className, children }: SareeIconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

/** Local icons only — kept out of the shared components/icons.tsx. */
export function CalendarIcon(props: SareeIconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17" />
      <path d="M8 3.5v3" />
      <path d="M16 3.5v3" />
    </Svg>
  )
}

export function CameraIcon(props: SareeIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8.5h3l1.4-2h7.2l1.4 2h3v10H4z" />
      <circle cx="12" cy="13.2" r="3.2" />
    </Svg>
  )
}
