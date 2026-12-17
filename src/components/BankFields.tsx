import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react'
import { useBankAccount, useBanks } from '../api/auth'
import { cx } from '../lib/format'
import { Select } from './Select'
import { Field, Input } from './ui'

/** Bank and account number, with the name on the account looked up once both are in. */
export function BankFields({
  bankCode,
  accountNumber,
  errors = {},
  inputClass,
  onChange,
}: {
  bankCode: string
  accountNumber: string
  errors?: { bankCode?: string; accountNumber?: string }
  inputClass?: string
  onChange: (v: { bankCode?: string; accountNumber?: string }) => void
}) {
  const banks = useBanks()
  const account = useBankAccount(bankCode, accountNumber)
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <Field label="Bank for payouts" error={errors.bankCode ?? (banks.error && !banks.isFetching ? banks.error.message : undefined)}>
          <Select searchable className={inputClass} disabled={!banks.data} placeholder={banks.isFetching ? 'Loading banks…' : 'Choose bank'} value={bankCode} invalid={!!errors.bankCode} options={banks.data ?? []} onChange={(bankCode) => onChange({ bankCode })} />
        </Field>
        <Field label="Account number" error={errors.accountNumber}>
          <Input
            inputMode="numeric"
            maxLength={10}
            className={cx('tabular-nums', inputClass)}
            placeholder="10 digits"
            value={accountNumber}
            invalid={!!errors.accountNumber}
            onChange={(x) => onChange({ accountNumber: x.target.value.replace(/\D/g, '').slice(0, 10) })}
          />
        </Field>
      </div>
      {!!bankCode && accountNumber.length === 10 && (
        <p
          role="status"
          className={cx('flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px]', account.isFetching ? 'bg-canvas text-muted' : account.data ? 'bg-ok-50 text-ok-fg' : 'bg-red-50 text-bad-fg')}
        >
          {account.isFetching ? <LoaderCircle size={16} className="shrink-0 animate-spin" /> : account.data ? <CircleCheck size={16} className="shrink-0" /> : <CircleX size={16} className="shrink-0" />}
          {account.isFetching ? 'Checking the account…' : (account.data?.accountName ?? account.error?.message)}
        </p>
      )}
    </>
  )
}
