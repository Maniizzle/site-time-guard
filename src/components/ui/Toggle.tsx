interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
}

/** Checkbox styled as an on/off control with an optional trailing label. */
export function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-500">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-indigo-600"
      />
      {label}
    </label>
  )
}
