import { useConfig } from './hooks/useConfig'
import { useUsage } from './hooks/useUsage'
import { Toggle } from './components/ui/Toggle'
import { Field } from './components/ui/Field'
import { TextInput } from './components/ui/TextInput'
import { SiteList } from './components/SiteList'
import { AddSiteForm } from './components/AddSiteForm'

/** Popup / options UI, composed from the component library and storage hooks. */
export default function App() {
  const { config, update, savedTick } = useConfig()
  const usage = useUsage()

  if (!config) {
    return <div className="w-96 p-4 text-sm text-gray-500">Loading…</div>
  }

  return (
    <div className="w-96 bg-white p-4 font-sans text-gray-800">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-base font-semibold">Site Time Guard</h1>
        <Toggle
          checked={config.enabled}
          onChange={(enabled) => update({ enabled })}
          label={config.enabled ? 'On' : 'Off'}
        />
      </header>

      <div className="mb-3 grid grid-cols-2 gap-3">
        <Field label="Daily limit (min)">
          <TextInput
            type="number"
            min={1}
            value={config.limitMinutes}
            onChange={(e) => update({ limitMinutes: Math.max(1, Number(e.target.value) || 1) })}
          />
        </Field>
        <Field label="Grace once (min)">
          <TextInput
            type="number"
            min={0}
            value={config.graceMinutes}
            onChange={(e) => update({ graceMinutes: Math.max(0, Number(e.target.value) || 0) })}
          />
        </Field>
      </div>

      <div className="mb-4">
        <Field label="Redirect me to">
          <TextInput
            type="url"
            value={config.redirectUrl}
            placeholder="https://drive.google.com"
            onChange={(e) => update({ redirectUrl: e.target.value })}
          />
        </Field>
      </div>

      <div className="mb-2 text-xs font-medium text-gray-600">Watched sites — today</div>
      <div className="mb-3">
        <SiteList
          sites={config.sites}
          usage={usage}
          limitMinutes={config.limitMinutes}
          onRemove={(site) => update({ sites: config.sites.filter((s) => s !== site) })}
        />
      </div>

      <AddSiteForm
        existing={config.sites}
        onAdd={(site) => update({ sites: [...config.sites, site] })}
      />

      <p className="mt-3 text-center text-[11px] text-gray-400">
        {savedTick > 0 ? 'Saved ✓ · applies to every tab instantly' : 'Resets at local midnight'}
      </p>
    </div>
  )
}
