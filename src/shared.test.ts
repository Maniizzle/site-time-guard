import { describe, it, expect } from 'vitest'
import {
  hostnameOf,
  normalizeSite,
  matchSite,
  isSameHost,
  localDateString,
  minutesFromMs,
  decideAction,
} from './shared'

describe('hostnameOf', () => {
  it('parses http/https hosts, lowercased', () => {
    expect(hostnameOf('https://X.com/feed')).toBe('x.com')
    expect(hostnameOf('http://sub.Example.COM')).toBe('sub.example.com')
  })
  it('rejects non-web and garbage', () => {
    expect(hostnameOf('chrome://extensions')).toBeNull()
    expect(hostnameOf('not a url')).toBeNull()
    expect(hostnameOf(undefined)).toBeNull()
    expect(hostnameOf(null)).toBeNull()
  })
})

describe('normalizeSite', () => {
  it('strips scheme, path, and leading www', () => {
    expect(normalizeSite('https://www.x.com/home')).toBe('x.com')
    expect(normalizeSite('  X.COM  ')).toBe('x.com')
    expect(normalizeSite('youtube.com/watch?v=1')).toBe('youtube.com')
  })
})

describe('matchSite', () => {
  const sites = ['x.com', 'youtube.com']
  it('matches exact and subdomains', () => {
    expect(matchSite('x.com', sites)).toBe('x.com')
    expect(matchSite('mobile.x.com', sites)).toBe('x.com')
    expect(matchSite('m.youtube.com', sites)).toBe('youtube.com')
  })
  it('does not match unrelated hosts or look-alike suffixes', () => {
    expect(matchSite('notx.com', sites)).toBeNull()
    expect(matchSite('example.com', sites)).toBeNull()
    expect(matchSite(null, sites)).toBeNull()
  })
})

describe('isSameHost', () => {
  it('treats subdomains of the target as the same host', () => {
    expect(isSameHost('drive.google.com', 'drive.google.com')).toBe(true)
    expect(isSameHost('a.drive.google.com', 'drive.google.com')).toBe(true)
    expect(isSameHost('evil-drive.google.com', 'drive.google.com')).toBe(false)
    expect(isSameHost(null, 'drive.google.com')).toBe(false)
  })
})

describe('localDateString', () => {
  it('formats local YYYY-MM-DD', () => {
    expect(localDateString(new Date(2026, 5, 20))).toBe('2026-06-20')
    expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('minutesFromMs', () => {
  it('floors to whole minutes', () => {
    expect(minutesFromMs(90_000)).toBe(1)
    expect(minutesFromMs(59_999)).toBe(0)
  })
})

describe('decideAction', () => {
  const base = 60 * 60_000 // 60 min
  const grace = 30 * 60_000 // 30 min

  it('allows time under the base limit', () => {
    expect(decideAction(10 * 60_000, base, 0, grace)).toBe('none')
  })
  it('offers the interstitial when first crossing the limit', () => {
    expect(decideAction(base, base, 0, grace)).toBe('interstitial')
    expect(decideAction(base + 5 * 60_000, base, 0, grace)).toBe('interstitial')
  })
  it('allows time again while inside a granted grace window', () => {
    expect(decideAction(base + 10 * 60_000, base, grace, grace)).toBe('none')
  })
  it('hard-redirects once the granted grace is also used up', () => {
    expect(decideAction(base + grace, base, grace, grace)).toBe('hard')
  })
  it('hard-redirects immediately when grace is disabled (0)', () => {
    expect(decideAction(base, base, 0, 0)).toBe('hard')
  })
})
