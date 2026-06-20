import { useEffect, useRef, useState } from 'react'

/**
 * Counts down from `seconds` to 0 (one tick/second) while `active` is true, then
 * fires `onComplete` exactly once. Resets if `active` toggles back on. Returns the
 * seconds remaining for display.
 */
export function useCountdown(seconds: number, active: boolean, onComplete: () => void) {
  const [remaining, setRemaining] = useState(seconds)
  // Keep the latest callback without re-arming the interval each render.
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    if (!active) return
    setRemaining(seconds)
    const id = window.setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [active, seconds])

  // Fire completion in its own effect so we never call setState-side-effects mid-update.
  useEffect(() => {
    if (active && remaining === 0) onCompleteRef.current()
  }, [active, remaining])

  return remaining
}
