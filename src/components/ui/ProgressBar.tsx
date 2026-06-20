/** Horizontal fill bar. `percent` is clamped to 0–100; `danger` turns it red. */
export function ProgressBar({ percent, danger = false }: { percent: number; danger?: boolean }) {
  const width = Math.min(100, Math.max(0, percent))
  return (
    <div className="h-1.5 w-full overflow-hidden rounded bg-gray-100">
      <div
        className={`h-full ${danger ? 'bg-red-500' : 'bg-indigo-500'}`}
        style={{ width: `${width}%` }}
      />
    </div>
  )
}
