import { type ReactNode } from 'react'

/** Plain white rounded surface. Padding/shadow come from the caller. */
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-white ${className}`}>{children}</div>
}
