// Thin async wrappers over chrome.storage.local. Used by BOTH the service worker
// and the React UI, so the read/merge/reset rules live in exactly one place.
//
// We use storage.local (not .sync): usage data is high-churn and device-specific,
// and .sync has tight quotas (~100KB, 1800 writes/hour) we'd blow through.

import {
  type Config,
  type Usage,
  STORAGE_KEYS,
  DEFAULT_CONFIG,
  localDateString,
} from './shared'

export async function getConfig(): Promise<Config> {
  const data = await chrome.storage.local.get(STORAGE_KEYS.config)
  // Merge over defaults so older stored configs gain new fields automatically.
  return { ...DEFAULT_CONFIG, ...(data[STORAGE_KEYS.config] as Partial<Config> | undefined) }
}

export async function setConfig(config: Config): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.config]: config })
}

/**
 * Read today's usage, lazily resetting it when the stored date is no longer today.
 * This is how the daily allowance "refills" at local midnight — no scheduled job.
 */
export async function getUsage(now: Date): Promise<Usage> {
  const today = localDateString(now)
  const data = await chrome.storage.local.get(STORAGE_KEYS.usage)
  const stored = data[STORAGE_KEYS.usage] as Usage | undefined
  if (!stored || stored.date !== today) {
    const fresh: Usage = { date: today, ms: {}, graceMs: {} }
    await chrome.storage.local.set({ [STORAGE_KEYS.usage]: fresh })
    return fresh
  }
  // Defensively backfill graceMs for records written by older versions.
  if (!stored.graceMs) stored.graceMs = {}
  return stored
}

export async function addUsage(site: string, ms: number, now: Date): Promise<Usage> {
  const usage = await getUsage(now)
  if (ms > 0) {
    usage.ms[site] = (usage.ms[site] ?? 0) + ms
    await chrome.storage.local.set({ [STORAGE_KEYS.usage]: usage })
  }
  return usage
}

/**
 * Grant the one-time daily grace extension for a site. No-op if grace was already
 * granted today, so it can never be claimed twice.
 */
export async function grantGrace(site: string, ms: number, now: Date): Promise<Usage> {
  const usage = await getUsage(now)
  if (ms > 0 && !usage.graceMs[site]) {
    usage.graceMs[site] = ms
    await chrome.storage.local.set({ [STORAGE_KEYS.usage]: usage })
  }
  return usage
}
