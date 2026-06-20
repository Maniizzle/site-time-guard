import { useEffect, useState } from 'react'
import { type Usage } from '../shared'
import { getUsage } from '../storage'

/** Polls today's usage so the popup's bars stay live while it's open. */
const REFRESH_MS = 3000

export function useUsage() {
  const [usage, setUsage] = useState<Usage>({ date: '', ms: {}, graceMs: {} })

  useEffect(() => {
    const refresh = () => void getUsage(new Date()).then(setUsage)
    refresh()
    const id = window.setInterval(refresh, REFRESH_MS)
    return () => window.clearInterval(id)
  }, [])

  return usage
}
