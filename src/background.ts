// Service worker: the tracking + enforcement engine.
//
// Design note — why timestamps, not a ticking counter:
// MV3 service workers are short-lived; Chrome suspends them after ~30s idle, which
// would kill any setInterval. So instead of counting up, we record *when* the
// currently-active site became active (`tracking.since`) in storage, and on each
// wake-up we "flush" the elapsed delta into the daily total. State lives in
// storage, so a suspend/restart loses nothing. A 1-minute alarm both re-wakes the
// worker and bounds our worst-case resolution to one minute.

import {
  type Config,
  type Usage,
  STORAGE_KEYS,
  DEFAULT_CONFIG,
  IDLE_THRESHOLD_SECONDS,
  TICK_PERIOD_MINUTES,
  hostnameOf,
  matchSite,
  isSameHost,
  decideAction,
} from './shared'
import { getConfig, getUsage, addUsage } from './storage'

interface Tracking {
  /** The configured site currently being viewed, or null if none/away. */
  site: string | null
  /** Epoch ms when this became the active site. */
  since: number
}

const ALARM_NAME = 'tick'

async function getTracking(): Promise<Tracking | undefined> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.tracking)
  return data[STORAGE_KEYS.tracking] as Tracking | undefined
}

async function setTracking(tracking: Tracking): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.tracking]: tracking })
}

/**
 * The site you're actively viewing right now, or null. "Active" means: the browser
 * window is focused, it has an active tab on a watched site, and you aren't idle.
 */
async function currentActiveSite(config: Config): Promise<string | null> {
  const idle = await chrome.idle.queryState(IDLE_THRESHOLD_SECONDS)
  if (idle !== 'active') return null

  const win = await chrome.windows.getLastFocused()
  if (!win || win.focused === false || win.id == null) return null

  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id })
  if (!tab) return null
  return matchSite(hostnameOf(tab.url), config.sites)
}

/** The extension's own interstitial page, carrying the triggering site. */
function interstitialUrl(site: string): string {
  return `${chrome.runtime.getURL('blocked.html')}?site=${encodeURIComponent(site)}`
}

/**
 * Where (if anywhere) a tab on `site` should be sent right now, or null to leave it
 * alone. Both the grace offer and the out-of-time case go to the interstitial page;
 * it decides whether to show the grace buttons or the 3-second redirect countdown.
 */
function targetFor(config: Config, usage: Usage, site: string): string | null {
  const action = decideAction(
    usage.ms[site] ?? 0,
    config.limitMinutes * 60_000,
    usage.graceMs[site] ?? 0,
    config.graceMinutes * 60_000,
  )
  return action === 'none' ? null : interstitialUrl(site)
}

/** Redirect every open tab that sits on an out-of-time watched site. */
async function enforceLimits(config: Config, now: Date): Promise<void> {
  const usage = await getUsage(now)
  const redirectHost = hostnameOf(config.redirectUrl)

  const tabs = await chrome.tabs.query({})
  for (const tab of tabs) {
    if (tab.id == null || !tab.url) continue
    const host = hostnameOf(tab.url)
    if (isSameHost(host, redirectHost)) continue // never redirect the destination
    const site = matchSite(host, config.sites)
    if (!site) continue
    const target = targetFor(config, usage, site)
    if (target) void chrome.tabs.update(tab.id, { url: target })
  }
}

/**
 * Core loop. Flush the time spent on the previously-active site, recompute the
 * active site, re-arm tracking, then enforce limits. Idempotent and safe to call
 * from any event.
 */
async function tick(): Promise<void> {
  const now = new Date()
  const nowMs = now.getTime()
  const config = await getConfig()

  const previous = await getTracking()
  if (previous?.site && previous.since) {
    await addUsage(previous.site, nowMs - previous.since, now)
  }

  const activeSite = config.enabled ? await currentActiveSite(config) : null
  await setTracking({ site: activeSite, since: nowMs })

  if (config.enabled) {
    await enforceLimits(config, now)
  }
}

/** Instant block when an out-of-time watched site is (re)navigated to. */
async function onNavigated(tabId: number, url: string | undefined): Promise<void> {
  const config = await getConfig()
  if (!config.enabled) return

  const host = hostnameOf(url)
  const redirectHost = hostnameOf(config.redirectUrl)
  if (isSameHost(host, redirectHost)) return

  const site = matchSite(host, config.sites)
  if (!site) return

  const usage = await getUsage(new Date())
  const target = targetFor(config, usage, site)
  if (target) void chrome.tabs.update(tabId, { url: target })
}

async function init(): Promise<void> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.config)
  if (!data[STORAGE_KEYS.config]) {
    await chrome.storage.local.set({ [STORAGE_KEYS.config]: DEFAULT_CONFIG })
  }
  chrome.idle.setDetectionInterval(IDLE_THRESHOLD_SECONDS)
  // Persistent alarm: survives worker suspension and re-wakes us every minute.
  await chrome.alarms.create(ALARM_NAME, { periodInMinutes: TICK_PERIOD_MINUTES })
  void tick()
}

chrome.runtime.onInstalled.addListener(() => void init())
chrome.runtime.onStartup.addListener(() => void init())

// Re-evaluate on anything that can change which site is active.
chrome.tabs.onActivated.addListener(() => void tick())
chrome.windows.onFocusChanged.addListener(() => void tick())
chrome.idle.onStateChanged.addListener(() => void tick())
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) void tick()
})

// Navigation: flush time AND enforce the block immediately.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    void tick()
    void onNavigated(tabId, changeInfo.url)
  } else if (changeInfo.status === 'complete') {
    void onNavigated(tabId, tab.url)
  }
})
