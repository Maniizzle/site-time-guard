# Site Time Guard

A Chrome (Manifest V3) extension that tracks how long you spend on chosen sites
each day and, once you pass your limit, sends you to a reading page instead — with
a single, optional **grace extension** before the hard stop.

Default behaviour: watch `x.com`, 60 min/day, one 30-min grace extension, then
redirect to Google Drive. All of it is configurable in the popup.

---

## How it works

```
┌──────────────┐   active site + elapsed time   ┌─────────────────────┐
│ background.ts │ ─────────────────────────────▶ │ chrome.storage.local│
│ (service      │ ◀───────────  config  ──────── │  config / usage     │
│  worker)      │                                └─────────────────────┘
│              │                                          ▲
│  enforce ────┼── over limit? ──▶ blocked.html           │ read/write
│              │   (grace buttons, else 3-2-1 countdown)   │
└──────────────┘                                  ┌───────┴────────┐
                                                  │ React UI       │
                                                  │ popup + options│
                                                  └────────────────┘
```

- **Tracking uses timestamps, not a ticking counter.** The worker records *when*
  the active site became active (`tracking.since`) and flushes the elapsed delta
  into the daily total on each wake-up. State lives in storage, so a suspended/
  restarted worker loses nothing.
- **"Active" means** the browser window is focused, has an active tab on a watched
  site, and you are not idle (no input for `IDLE_THRESHOLD_SECONDS`).
- **A 1-minute alarm** keeps re-waking the worker and bounds worst-case resolution
  to one minute.
- **Daily reset is lazy:** usage is keyed by local date; reads on a new day return
  a fresh record. The allowance "refills" at local midnight with no scheduled job.
- **Grace** is granted once per site per day from the interstitial. While inside the
  granted window you're allowed back on the site; once it's also used up, every
  visit shows a **3-second countdown** on `blocked.html` and then redirects to the
  reading page until midnight.

### Project layout

```
src/
  shared.ts         Pure types/constants/logic (decideAction, matchSite, …) — unit-tested
  storage.ts        chrome.storage.local wrappers (single source of truth for reads/writes)
  background.ts     Service worker: tracking + enforcement
  App.tsx           Popup/options UI (composed from components/ + hooks/)
  BlockedPage.tsx   The "time's up" interstitial
  components/ui/    Reusable primitives: Button, Card, Field, TextInput, Toggle, ProgressBar
  components/       Feature components: SiteRow, SiteList, AddSiteForm
  hooks/            useConfig (load + auto-save), useUsage (live polling)
public/manifest.json  MV3 manifest (copied to dist/ verbatim)
```

---

## Develop & build

```bash
npm install
npm run build      # tsc --noEmit + vite build  ->  dist/
npm test           # vitest (pure logic in shared.ts)
npm run typecheck  # tsc --noEmit only
```

`npm run dev` serves the UI on localhost for fast iteration, but the `chrome.*`
APIs only exist inside the extension — load `dist/` in Chrome to test real
behaviour.

### Load it locally (unpacked)

1. `npm run build`
2. Open `chrome://extensions/`
3. Toggle **Developer mode** (top-right)
4. **Load unpacked** → select the **`dist/`** folder (not the repo root)
5. After each rebuild, click the **refresh** icon on the extension card

**Quick test:** set the limit to 1 min and grace to 1 min in the popup, browse
`x.com` for ~a minute → interstitial appears → "Give me 1 more minute" returns you
to the page → after that minute it hard-redirects to Drive and stays blocked.

---

## Design tradeoffs

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Time accounting | Timestamp diffing flushed on events/alarm | `setInterval` counter | MV3 suspends idle workers (~30s); an interval silently dies. Timestamps in storage survive restarts. |
| Resolution | 1-minute alarm | Sub-minute polling | Chrome clamps alarms to ≥1 min; finer polling burns battery for little gain on hour-scale limits. |
| Storage area | `storage.local` | `storage.sync` | Usage is high-churn and device-specific; `.sync` has tight quotas (~100 KB, ~1800 writes/hr) we'd exceed. Tradeoff: settings don't follow you across machines. |
| Enforcement | Redirect tab via `tabs.update` | `declarativeNetRequest` block | Redirect lets us show a *friendly* interstitial and offer grace; a hard network block can't. |
| Service worker | Module worker sharing `shared.ts`/`storage.ts` with the UI | Standalone bundled SW | One source of truth for logic/types. Tradeoff: requires `"type": "module"` and the imported chunk to be web-accessible. |
| Build tooling | Plain Vite multi-entry | `@crxjs/vite-plugin` | Avoids a beta dependency; the cost is manually pinning `background.js`'s output name and listing assets in `web_accessible_resources`. |
| Grace model | One extension per site per day, fixed length | Unlimited / snooze-style | A single, finite escape hatch nudges without nagging. Set grace to 0 to remove it entirely. |

---

## Gotchas (read before changing things)

- **Load `dist/`, never the repo root.** The manifest, `background.js`, and built
  HTML only line up after a build.
- **MV3 worker suspension.** Don't keep state in module-level variables expecting it
  to persist — it won't. Persist anything that must survive to `chrome.storage`.
- **`background.js` name is pinned** in `vite.config.ts` (`entryFileNames`). The
  manifest references it by that literal name; if you let it get hashed, the worker
  won't load.
- **Module worker + web-accessible chunks.** Because the worker imports a shared
  chunk under `assets/`, and the tab navigates to `blocked.html` (which loads its
  own `assets/` chunk), `web_accessible_resources` must include `assets/*`. Drop it
  and the interstitial silently fails to load.
- **`<all_urls>` host permission** is broad — it's what lets the worker read tab URLs
  and redirect any tab. Reviewers will ask why; see the publishing notes.
- **Tracking granularity is ~1 minute.** Usage can lag reality by up to the tick
  interval; fine for hour-scale limits, not for second-precision.
- **Redirect-loop guard.** `isSameHost` stops us redirecting the destination onto
  itself. If you point `redirectUrl` at a site that's *also* on the watch list,
  you'll create a loop — don't.
- **Tailwind purge.** Classes are only kept if they appear literally in files listed
  under `content` in `tailwind.config.js`. Build class names dynamically and they'll
  be stripped from the production CSS.
- **Counts only the last-focused window's active tab.** A watched site playing in a
  background window isn't counted — intentional, but worth knowing.

---

## Publishing for others to use

### Option A — share the unpacked folder (no store, no review)
Build, zip the **`dist/`** folder, and send it. The recipient enables Developer mode
and uses **Load unpacked**. Simplest for friends/internal use; Chrome shows an
"installed in developer mode" warning and it won't auto-update.

### Option B — Chrome Web Store (public, auto-updating)

1. **One-time setup:** register a Chrome Web Store developer account (one-time ~$5
   USD fee) at <https://chrome.google.com/webstore/devconsole>.
2. **Bump `version`** in `public/manifest.json` for every upload (must increase).
3. **Add icons.** Provide 16/32/48/128 px PNGs and reference them in the manifest
   (`"icons"` and `"action".default_icon`). The store requires a 128 px icon plus at
   least one screenshot (1280×800 or 640×400).
4. **Build & zip:** `npm run build`, then zip the **contents of `dist/`** (the
   `manifest.json` must be at the zip root, not inside a subfolder).
5. **Create a listing** in the dev console: upload the zip, write the description,
   add screenshots, pick a category, and provide a **privacy policy URL** (required
   once you touch user activity/permissions).
6. **Justify permissions.** The review form asks for a reason per permission. Have
   answers ready:
   - `tabs` / `<all_urls>` — "read the active tab's URL to measure time on
     user-chosen sites and redirect them when over their self-set limit."
   - `storage` — "save the user's settings and today's usage locally."
   - `alarms` / `idle` — "wake the worker periodically and avoid counting idle time."
   - **Data use:** declare that all data stays on-device (`storage.local`); nothing
     is transmitted. That keeps the privacy review simple.
7. **Submit for review.** Turnaround is typically hours-to-days. Broad host
   permissions (`<all_urls>`) can lengthen it — if you only ever watch a fixed set of
   sites, consider narrowing `host_permissions` to those domains to speed review and
   reduce the scary install prompt.

> **Tip:** to publish privately, set the listing visibility to **Unlisted** (anyone
> with the link) or **Private** (specific testers / a Google Workspace org) instead
> of Public.
```
