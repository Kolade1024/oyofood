import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useBankAccount } from '../../api/auth'
import { useDeletePayoutBank, usePayoutBanks, useSavePayoutBank, useSetDefaultPayoutBank } from '../../api/restaurant'
import type { PayoutBank } from '../../api/restaurant'
import { BankFields } from '../../components/BankFields'
import { Badge, Button, Card, CardHeader, ConfirmDialog, Modal, Skeleton, useLatchedValue } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { ApiError } from '../../lib/api'

/** The accounts withdrawals can be paid into. */
export function PayoutAccounts() {
  const { notify } = useApp()
  const { data, error, refetch } = usePayoutBanks()
  const makeDefault = useSetDefaultPayoutBank()
  const remove = useDeletePayoutBank()
  const [editing, setEditing] = useState<PayoutBank | 'new'>()
  const [form, setForm] = useState(0)
  const [removing, setRemoving] = useState<PayoutBank>()
  const shown = useLatchedValue(removing)
  const shownEdit = useLatchedValue(editing)
  // A new key each time, so the form never opens with what was typed before.
  const edit = (b: PayoutBank | 'new') => {
    setForm((n) => n + 1)
    setEditing(b)
  }

  return (
    <Card className="flex flex-col p-5">
      <CardHeader
        title="Bank accounts"
        action={
          data && (
            <Button variant="secondary" size="sm" onClick={() => edit('new')}>
              Add account
            </Button>
          )
        }
      />
      {!data ? (
        error ? (
          <div className="mt-4 text-[13px]">
            <p>{error.message}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <Skeleton className="mt-4 h-20" />
        )
      ) : !data.length ? (
        <p className="mt-4 text-[13px] text-muted">No bank account yet. Add one to receive your money.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {data.map((b) => (
            <li key={b.id} className="py-3.5 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium">{b.bankName}</p>
                {b.isDefault && <Badge tone="ok">Default</Badge>}
              </div>
              <p className="mt-0.5 text-[13px] tabular-nums text-gray-700">{b.accountNumber}</p>
              <p className="mt-0.5 break-words text-[13px] text-muted">{b.accountName}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" aria-label={`Change ${b.bankName} account`} onClick={() => edit(b)}>
                  Change
                </Button>
                {!b.isDefault && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={makeDefault.isPending && makeDefault.variables === b.id}
                      disabled={makeDefault.isPending}
                      onClick={() => makeDefault.mutate(b.id, { onSuccess: () => notify(`Withdrawals now go to ${b.bankName}`) })}
                    >
                      Make default
                    </Button>
                    <Button variant="dangerSoft" size="sm" aria-label={`Delete ${b.bankName} account`} onClick={() => setRemoving(b)}>
                      Delete
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <AccountModal key={form} open={!!editing} bank={shownEdit === 'new' ? undefined : (shownEdit ?? undefined)} onClose={() => setEditing(undefined)} />

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(undefined)}
        onConfirm={() => {
          if (removing) remove.mutate(removing.id, { onSuccess: () => notify('Bank account deleted') })
          setRemoving(undefined)
        }}
        title="Delete this bank account?"
        description={shown ? `${shown.bankName}, ${shown.accountNumber}. You can add it again later.` : ''}
        confirmLabel="Delete"
        icon={<Trash2 size={16} />}
      />
    </Card>
  )
}

function AccountModal({ open, bank, onClose }: { open: boolean; bank?: PayoutBank; onClose: () => void }) {
  const { notify } = useApp()
  const save = useSavePayoutBank()
  const [v, setV] = useState({ bankCode: bank?.bankCode ?? '', accountNumber: '' })
  const account = useBankAccount(v.bankCode, v.accountNumber)
  // The bank is asked again on save, so a lookup that is down does not block the owner.
  const notFound = account.error instanceof ApiError && account.error.status >= 400 && account.error.status < 500
  const ready = !!v.bankCode && v.accountNumber.length === 10 && !notFound && !account.isFetching

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={bank ? 'Change bank account' : 'Add bank account'}
      description={bank ? `This replaces ${bank.bankName}, ${bank.accountNumber}.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="bank-form" loading={save.isPending} disabled={!ready}>
            Save account
          </Button>
        </>
      }
    >
      <form
        id="bank-form"
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ready || save.isPending) return
          save.mutate(
            { id: bank?.id, ...v },
            {
              onSuccess: () => {
                notify('Bank account saved')
                onClose()
              },
            },
          )
        }}
      >
        <BankFields
          {...v}
          onChange={(x) => {
            setV((v) => ({ ...v, ...x }))
            save.reset()
          }}
        />
        {save.error && (
          <p role="alert" className="text-[13px] font-medium text-bad-fg">
            {save.error.message}
          </p>
        )}
      </form>
    </Modal>
  )
}
