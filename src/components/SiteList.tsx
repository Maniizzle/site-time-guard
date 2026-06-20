import { type Usage } from '../shared'
import { SiteRow } from './SiteRow'

interface SiteListProps {
  sites: string[]
  usage: Usage
  limitMinutes: number
  onRemove: (site: string) => void
}

/** Renders the watched-site rows, or an empty hint when there are none. */
export function SiteList({ sites, usage, limitMinutes, onRemove }: SiteListProps) {
  if (sites.length === 0) {
    return <p className="text-xs text-gray-400">No sites yet. Add one below.</p>
  }
  return (
    <ul className="space-y-2">
      {sites.map((site) => (
        <SiteRow
          key={site}
          site={site}
          spentMs={usage.ms[site] ?? 0}
          graceMs={usage.graceMs[site] ?? 0}
          limitMinutes={limitMinutes}
          onRemove={onRemove}
        />
      ))}
    </ul>
  )
}
