import { useState } from 'react'

interface Props {
  value: number
  min: number
  max?: number
  step?: number
  /** Report this when the field is emptied; by default the stored value stays. */
  empty?: number
  disabled?: boolean
  label?: string
  onChange: (n: number) => void
}

/**
 * A whole-number field that can be emptied while typing. The text being typed
 * lives here; only a whole number of at least `min` is reported (capped at
 * `max`), and leaving the field shows the stored value again. Reporting every
 * keystroke turned "clear, then 30" into 130.
 */
export function NumberInput({ value, min, max = Infinity, step = 1, empty, disabled, label, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={Number.isFinite(max) ? max : undefined}
      step={step}
      disabled={disabled}
      aria-label={label}
      value={draft ?? value}
      onChange={(e) => {
        const n = Math.floor(e.target.valueAsNumber)
        setDraft(n > max ? String(max) : e.target.value)
        if (n >= min) onChange(Math.min(max, n))
        else if (e.target.value === '' && empty !== undefined) onChange(empty)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}
