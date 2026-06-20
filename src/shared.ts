// Pure, side-effect-free domain logic shared by the service worker and the UI.
// Keeping this free of `chrome.*` calls makes it unit-testable (see shared.test.ts)
// and gives both contexts a single source of truth for types and constants.

export interface Config {
  /** Master on/off switch. When false, nothing is tracked or redirected. */
  enabled: boolean
  /** Daily allowance per site, in minutes. */
  limitMinutes: number
  /** One-time extension offered when you hit the limit, in minutes. 0 disables grace. */
  graceMinutes: number
  /** Where to send you once a site is fully out of time. */
  redirectUrl: string
  /** Bare hostnames to watch, e.g. "x.com" (matches subdomains too). */
  sites: string[]
}

export interface Usage {
  /** Local calendar day this record covers, "YYYY-MM-DD". */
  date: string
  /** Milliseconds spent today, keyed by the configured site string. */
  ms: Record<string, number>
  /** Grace minutes (in ms) already granted today, keyed by site. At most one grant. */
  graceMs: Record<string, number>
}

/** What enforcement should do for a site right now. */
export type EnforceAction = 'none' | 'interstitial' | 'hard'

export const STORAGE_KEYS = {
  config: 'config',
  usage: 'usage',
  tracking: 'tracking',
} as const

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  limitMinutes: 60,
  graceMinutes: 30,
  redirectUrl: 'https://drive.google.com',
  sites: ['x.com'],
}

/** Seconds of no input before we treat you as "away" and stop counting. */
export const IDLE_THRESHOLD_SECONDS = 60
/** How often the keep-alive alarm fires (also our worst-case tracking resolution). */
export const TICK_PERIOD_MINUTES = 1

/**
 * "Today" as a local-time YYYY-MM-DD string, so the daily counter resets at the
 * user's local midnight rather than UTC midnight.
 */
export function localDateString(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Lowercase hostname for an http(s) URL, or null if unparseable / non-web. */
export function hostnameOf(url: string | undefined | null): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    return u.hostname.toLowerCase()
  } catch {
    return null
  }
}

/** Normalize user input ("https://www.X.com/home") into a bare host ("x.com"). */
export function normalizeSite(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '')
}

/**
 * Return the configured site that a hostname belongs to (exact match or a
 * subdomain of it), or null. "mobile.x.com" matches the entry "x.com";
 * "notx.com" does not.
 */
export function matchSite(hostname: string | null, sites: string[]): string | null {
  if (!hostname) return null
  for (const raw of sites) {
    const site = normalizeSite(raw)
    if (!site) continue
    if (hostname === site || hostname.endsWith('.' + site)) return raw
  }
  return null
}

/** Is `host` the redirect destination itself? Used to avoid redirect loops. */
export function isSameHost(host: string | null, other: string | null): boolean {
  if (!host || !other) return false
  return host === other || host.endsWith('.' + other)
}

export function minutesFromMs(ms: number): number {
  return Math.floor(ms / 60_000)
}

/**
 * Decide what to do for a site given today's numbers. Pure so it can be unit-tested
 * and reused by both the worker and the UI.
 *
 *  - Under the effective limit (base + any granted grace) -> 'none'.
 *  - Over it, grace still available             -> 'interstitial' (offer the extension).
 *  - Over it, grace already used or disabled    -> 'hard' (redirect to reading page).
 */
export function decideAction(
  spentMs: number,
  baseLimitMs: number,
  graceGrantedMs: number,
  graceAllowanceMs: number,
): EnforceAction {
  if (spentMs < baseLimitMs + graceGrantedMs) return 'none'
  if (graceGrantedMs > 0 || graceAllowanceMs === 0) return 'hard'
  return 'interstitial'
}
