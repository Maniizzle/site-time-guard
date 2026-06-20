import { minutesFromMs } from '../shared'
import { ProgressBar } from './ui/ProgressBar'

interface SiteRowProps {
  site: string
  spentMs: number
  graceMs: number
  limitMinutes: number
  onRemove: (site: string) => void
}

/** One watched site: name, time spent vs. its (grace-aware) limit, and a remove button. */
export function SiteRow({ site, spentMs, graceMs, limitMinutes, onRemove }: SiteRowProps) {
  const limitMs = limitMinutes * 60_000
  const effectiveMs = limitMs + graceMs
  const over = spentMs >= effectiveMs
  const percent = effectiveMs ? (spentMs / effectiveMs) * 100 : 0
  const inGrace = graceMs > 0 && !over

  return (
    <li className="rounded border border-gray-200 p-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{site}</span>
        <div className="flex items-center gap-2">
          <span className={`text-xs ${over ? 'font-semibold text-red-600' : 'text-gray-500'}`}>
            {minutesFromMs(spentMs)}/{minutesFromMs(effectiveMs)}m
            {inGrace ? ' · grace' : ''}
            {over ? ' · blocked' : ''}
          </span>
          <button
            onClick={() => onRemove(site)}
            className="text-xs text-gray-400 hover:text-red-600"
            aria-label={`Remove ${site}`}
          >
            ✕
          </button>
        </div>
      </div>
      <div className="mt-1">
        <ProgressBar percent={percent} danger={over} />
      </div>
    </li>
  )
}
