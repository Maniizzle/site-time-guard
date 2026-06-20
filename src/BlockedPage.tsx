import { useEffect, useState } from 'react'
import { type Config } from './shared'
import { getConfig, getUsage, grantGrace } from './storage'
import { Card } from './components/ui/Card'
import { Button } from './components/ui/Button'
import { useCountdown } from './hooks/useCountdown'

/** Seconds shown before the automatic redirect to the reading page. */
const REDIRECT_COUNTDOWN_SECONDS = 3

/**
 * Full-tab interstitial shown when a watched site runs out of time. Two modes:
 *  - grace still available  -> offer the one-time extension (or go read now)
 *  - grace used / disabled  -> 3-second countdown, then redirect to the reading page
 * The triggering site arrives as the ?site= query param.
 */
export default function BlockedPage() {
  const [config, setConfig] = useState<Config | null>(null)
  const [graceAvailable, setGraceAvailable] = useState(false)
  const site = new URLSearchParams(window.location.search).get('site') ?? ''

  useEffect(() => {
    void Promise.all([getConfig(), getUsage(new Date())]).then(([cfg, usage]) => {
      setConfig(cfg)
      setGraceAvailable(cfg.graceMinutes > 0 && !usage.graceMs[site])
    })
  }, [site])

  const goRead = () => {
    if (config) window.location.href = config.redirectUrl
  }

  const extend = async () => {
    if (!config) return
    await grantGrace(site, config.graceMinutes * 60_000, new Date())
    // Return to the exact page they were on (the worker navigated this tab here).
    if (window.history.length > 1) window.history.back()
    else window.location.href = `https://${site}`
  }

  // Count down only once config is loaded and there's no grace to offer.
  const countingDown = config !== null && !graceAvailable
  const remaining = useCountdown(REDIRECT_COUNTDOWN_SECONDS, countingDown, goRead)

  if (!config) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">
        Loading…
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amber-50 to-stone-100 p-6 font-sans">
      <Card className="w-full max-w-md p-8 text-center shadow-xl">
        <div className="mb-4 text-5xl">⏳</div>
        <h1 className="mb-2 text-xl font-semibold text-gray-900">
          Time's up on {site || 'this site'}
        </h1>

        {graceAvailable ? (
          <>
            <p className="mb-6 text-sm leading-relaxed text-gray-500">
              You've used your daily limit here. Take a breath — maybe read something instead?
            </p>
            <div className="flex flex-col gap-3">
              <Button onClick={goRead}>Go read now</Button>
              <Button variant="secondary" onClick={extend}>
                Give me {config.graceMinutes} more minutes
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mb-6 text-sm leading-relaxed text-gray-500">
              Taking you to your reading page in…
            </p>
            <div
              className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 text-3xl font-bold text-indigo-600"
              aria-live="polite"
              role="timer"
            >
              {remaining}
            </div>
            <Button variant="secondary" onClick={goRead}>
              Go now
            </Button>
          </>
        )}
      </Card>
    </div>
  )
}
