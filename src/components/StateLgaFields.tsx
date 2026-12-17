import { useLgas } from '../api/auth'
import { nigerianStates } from '../data/mock'
import { Select } from './Select'
import { Field, Input } from './ui'

/** State, then the LGAs of that state. */
export function StateLgaFields({ state, lga, errors = {}, className, onChange }: { state: string; lga: string; errors?: { state?: string; lga?: string }; className?: string; onChange: (v: { state: string; lga: string }) => void }) {
  const lgas = useLgas(state)
  return (
    <>
      <Field label="State" error={errors.state}>
        <Select searchable className={className} placeholder="Choose state" value={state} invalid={!!errors.state} options={nigerianStates} onChange={(s) => s !== state && onChange({ state: s, lga: '' })} />
      </Field>
      <Field label="LGA" error={errors.lga}>
        {lgas.isError ? (
          // The list can't be loaded for every state, so let the owner type it.
          <Input className={className} placeholder="Enter your LGA" value={lga} invalid={!!errors.lga} onChange={(e) => onChange({ state, lga: e.target.value })} />
        ) : (
          <Select
            searchable
            className={className}
            disabled={!lgas.data}
            placeholder={state && !lgas.data ? 'Loading…' : 'Choose LGA'}
            value={lga}
            invalid={!!errors.lga}
            options={lgas.data ?? []}
            onChange={(x) => onChange({ state, lga: x })}
          />
        )}
      </Field>
    </>
  )
}
