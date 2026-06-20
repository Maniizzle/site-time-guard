import { useState } from 'react'
import { normalizeSite } from '../shared'
import { Button } from './ui/Button'
import { TextInput } from './ui/TextInput'

interface AddSiteFormProps {
  existing: string[]
  onAdd: (site: string) => void
}

/** Input + button to append a normalized, de-duplicated site to the watch list. */
export function AddSiteForm({ existing, onAdd }: AddSiteFormProps) {
  const [value, setValue] = useState('')

  const submit = () => {
    const site = normalizeSite(value)
    if (site && !existing.includes(site)) onAdd(site)
    setValue('')
  }

  return (
    <div className="flex gap-2">
      <TextInput
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="add a site, e.g. youtube.com"
      />
      <Button onClick={submit}>Add</Button>
    </div>
  )
}
