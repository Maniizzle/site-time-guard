import { useEffect, useRef, useState } from 'react'
import { type Config } from '../shared'
import { getConfig, setConfig } from '../storage'

/**
 * Loads config from storage and auto-persists it on every change (skipping the
 * initial hydration). Returns the config, a partial-update setter, and a counter
 * that increments on each save for "Saved ✓" affordances.
 */
export function useConfig() {
  const [config, setConfigState] = useState<Config | null>(null)
  const [savedTick, setSavedTick] = useState(0)
  const hydrated = useRef(false)

  useEffect(() => {
    void getConfig().then((c) => {
      setConfigState(c)
      hydrated.current = true
    })
  }, [])

  useEffect(() => {
    if (!config || !hydrated.current) return
    void setConfig(config).then(() => setSavedTick((n) => n + 1))
  }, [config])

  const update = (patch: Partial<Config>) =>
    setConfigState((c) => (c ? { ...c, ...patch } : c))

  return { config, update, savedTick }
}
