import { useState } from 'react'
import { Percent, Plus, TriangleAlert } from 'lucide-react'
import { Badge, Button, ConfirmDialog, EmptyState, Field, Input, PageBody, PageHeader, Sheet, Skeleton, StatCard, Tabs, useLatchedValue } from '../../components/ui'
import { DatePicker } from '../../components/DateTimePickers'
import { Select } from '../../components/Select'
import { useApp } from '../../context/AppContext'
import { useCategories } from '../../api/menu'
import { useCreatePromotion, useDeletePromotion, usePromotions, useTogglePromotion } from '../../api/promotions'
import type { Promotion } from '../../data/mock'
import { cx } from '../../lib/format'
import { listCard } from '../../lib/viewTransition'

type Tab = 'active' | 'scheduled' | 'expired'

const emptyForm = {
  name: '',
  code: '',
  type: 'percent',
  value: '',
  minOrder: '3500',
  cap: '150',
  start: '',
  end: '',
  category: 'all',
}

export default function Promotions() {
  const { notify } = useApp()
  const { data: promotions = [], isPending, error } = usePromotions()
  const { data: categories = [] } = useCategories()
  const create = useCreatePromotion()
  const toggle = useTogglePromotion()
  const remove = useDeletePromotion()
  const [deleting, setDeleting] = useState<Promotion>()
  const shown = useLatchedValue(deleting)
  const [tab, setTab] = useState<Tab>('active')
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formOpen, setFormOpen] = useState(false)

  const count = (s: Tab) => promotions.filter((p) => p.status === s).length
  const list = promotions.filter((p) => p.status === tab)
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const submit = (publish: boolean) => {
    const errs: Record<string, string> = {}
    if (form.name.trim().length < 3) errs.name = 'Name your promotion'
    if (!/^[A-Z0-9]{4,12}$/.test(form.code)) errs.code = '4–12 letters/numbers'
    else if (promotions.some((p) => p.code === form.code)) errs.code = 'Code already in use'
    const v = Number(form.value)
    if (!v || (form.type === 'percent' && v > 90)) errs.value = form.type === 'percent' ? '1–90%' : 'Enter an amount'
    if (!form.start || !form.end) errs.start = 'Pick start and end dates'
    else if (form.end < form.start) errs.start = 'End date must be after start date'
    setErrors(errs)
    if (Object.keys(errs).length || create.isPending) return

    create.mutate(
      {
        name: form.name.trim(),
        couponVoucherCode: form.code,
        itemCategoryId: form.category === 'all' ? null : form.category,
        discountType: form.type === 'percent' ? 'Percentage' : 'FixedAmount',
        discountValue: v,
        minimumOrderRequirement: Number(form.minOrder) || 0,
        maxRedemptionsBudget: Number(form.cap) || 0,
        // The whole of the first and last day count, in the owner's own time zone.
        startDate: new Date(`${form.start}T00:00:00`).toISOString(),
        endDate: new Date(`${form.end}T23:59:59`).toISOString(),
        isActive: publish,
      },
      {
        onSuccess: (p) => {
          setForm(emptyForm)
          setTab(p.status)
          setFormOpen(false)
          notify(!publish ? 'Promotion saved as draft' : `${p.code} is ${p.status === 'active' ? 'live' : 'scheduled'}!`)
        },
      },
    )
  }

  const openForm = () => {
    setErrors({})
    setFormOpen(true)
  }
  const errorCount = Object.keys(errors).length

  return (
    <>
      <PageHeader
        title="Promotions"
        subtitle="You fund every discount you offer."
        actions={
          <Button icon={<Plus size={16} />} onClick={openForm}>
            New promotion
          </Button>
        }
      >
        <Tabs
          label="Promotion status"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'active', label: 'Active', count: count('active') },
            { id: 'scheduled', label: 'Scheduled', count: count('scheduled') },
            { id: 'expired', label: 'Ended', count: count('expired') },
          ]}
        />
      </PageHeader>

      <PageBody>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Active campaigns" value={count('active')} />
          <StatCard label="Redemptions" value="348" hint="31% of monthly orders" />
          <StatCard label="Promo revenue" value="₦1,642,800" delta="+34%" hint="sales lift" />
          <StatCard
            label="Discount cost"
            value="₦184,200"
            hint={
              <>
                Net ROI <span className="font-medium text-ink">8.9×</span>
              </>
            }
          />
        </div>

        {isPending ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading promotions">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-56 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <EmptyState icon={<Percent size={18} />} title="Promotions couldn't load" description={/error while compiling/i.test(error.message) ? "The server can't list promotions yet. It needs a fix in the API." : error.message} />
        ) : list.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => (
              <PromoCard
                key={p.id}
                promo={p}
                busy={toggle.isPending && toggle.variables.id === p.id}
                deleting={remove.isPending && remove.variables === p.id}
                onDelete={() => setDeleting(p)}
                onToggle={() =>
                  toggle.mutate(p, {
                    onSuccess: (next) => notify(!next.on ? `${p.code} paused` : `${p.code} is ${next.status === 'active' ? 'live' : 'scheduled'}`, next.on ? 'ok' : 'info'),
                  })
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Percent size={18} />}
            title={tab === 'expired' ? 'No ended campaigns' : `No ${tab} campaigns`}
            description="Coupons are a quick way to bring customers back on slower days."
            action={
              tab !== 'expired' && (
                <Button size="sm" icon={<Plus size={14} />} onClick={openForm}>
                  New promotion
                </Button>
              )
            }
          />
        )}
      </PageBody>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(undefined)}
        title={`Delete ${shown?.code}?`}
        description={shown?.status === 'active' ? 'Customers can no longer use this code. To stop it for a while, pause it instead.' : "This can't be undone."}
        confirmLabel="Delete"
        onConfirm={() => {
          const p = deleting!
          setDeleting(undefined)
          remove.mutate(p.id, { onSuccess: () => notify(`${p.code} deleted`) })
        }}
      />

      <Sheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="New promotion"
        footer={
          <>
            {errorCount > 0 && (
              <p role="alert" className="mr-auto flex items-center gap-1.5 self-center text-[13px] font-medium text-bad-fg">
                <TriangleAlert size={14} /> Fix {errorCount} {errorCount === 1 ? 'field' : 'fields'} to continue
              </p>
            )}
            <Button variant="secondary" disabled={create.isPending} onClick={() => submit(false)}>
              Save as draft
            </Button>
            <Button loading={create.isPending} onClick={() => submit(true)}>
              Publish
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Field label="Name" required error={errors.name} hint="Only you see this.">
            <Input placeholder="e.g. Month-end suya feast" value={form.name} invalid={!!errors.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Coupon code" required error={errors.code} hint="4–12 letters or numbers. Customers type this at checkout.">
            <Input
              className="font-mono uppercase tracking-widest"
              placeholder="SUYA20"
              value={form.code}
              invalid={!!errors.code}
              maxLength={12}
              onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Discount type" required>
              <Select
                value={form.type}
                onChange={(type) => set({ type })}
                options={[
                  { value: 'percent', label: 'Percentage (%)' },
                  { value: 'fixed', label: 'Fixed amount (₦)' },
                ]}
              />
            </Field>
            <Field label="Discount value" required error={errors.value}>
              <Input
                inputMode="numeric"
                placeholder={form.type === 'percent' ? '20' : '500'}
                value={form.value}
                invalid={!!errors.value}
                onChange={(e) => set({ value: e.target.value.replace(/\D/g, '') })}
                right={form.type === 'percent' ? '% off' : '₦ off'}
              />
            </Field>
            <Field label="Minimum order (₦)" required>
              <Input inputMode="numeric" value={form.minOrder} onChange={(e) => set({ minOrder: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="Redemption limit" optional>
              <Input inputMode="numeric" value={form.cap} right="uses" onChange={(e) => set({ cap: e.target.value.replace(/\D/g, '') })} />
            </Field>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium">
              Runs from<span className="ml-0.5 text-brand-fg">*</span>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <DatePicker aria-label="Start date" placeholder="Start date" value={form.start} invalid={!!errors.start} onChange={(start) => set({ start })} />
              <DatePicker aria-label="End date" placeholder="End date" value={form.end} min={form.start} invalid={!!errors.start} onChange={(end) => set({ end })} />
            </div>
            {errors.start && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-bad-fg">
                {errors.start}
              </p>
            )}
          </div>

          <Field label="Applies to" required>
            <Select value={form.category} onChange={(category) => set({ category })} options={[{ value: 'all', label: 'Entire store menu' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
          </Field>
        </div>
      </Sheet>
    </>
  )
}

function PromoCard({ promo: p, busy, deleting, onToggle, onDelete }: { promo: Promotion; busy: boolean; deleting: boolean; onToggle: () => void; onDelete: () => void }) {
  return (
    <div
      style={listCard(p.id)}
      className={cx('flex flex-col rounded-xl border border-transparent bg-white p-5 shadow-card', p.status === 'expired' && 'opacity-70')}
    >
      <div className="flex items-center justify-between gap-2">
        {p.status === 'active' && (
          <Badge tone="ok">
            Active
          </Badge>
        )}
        {p.status === 'scheduled' && <Badge tone="gray">{p.on ? 'Scheduled' : 'Paused'}</Badge>}
        {p.status === 'expired' && <Badge tone="gray">Ended</Badge>}
        <span className="rounded-md border border-dashed border-line-strong bg-canvas px-2 py-0.5 font-mono text-xs font-medium tracking-wider">{p.code}</span>
      </div>
      <h3 className="mt-3 text-[15px] font-semibold">{p.name}</h3>
      <p className="mt-1 text-[13px] leading-5 text-muted">{p.description}</p>
      <div className="mb-4 mt-4 space-y-3 border-t border-line pt-4 text-[13px]">
        {p.cap && (
          <p className="flex justify-between">
            <span className="text-muted">Redemption limit</span>
            <span className="font-medium tabular-nums">{p.cap} uses</span>
          </p>
        )}
        <p className="text-muted">
          <span className="text-gray-700">{p.period}</span>
          <br />
          {p.eligible}
        </p>
      </div>
      <div className="mt-auto flex justify-between border-t border-line pt-3">
        <Button variant="ghost" size="sm" className="-ml-2 text-bad-fg" aria-label={`Delete ${p.code}`} loading={deleting} disabled={busy} onClick={onDelete}>
          Delete
        </Button>
        {p.status !== 'expired' && (
          <Button variant="ghost" size="sm" className="-mr-2" loading={busy} disabled={deleting} onClick={onToggle}>
            {p.on ? 'Pause' : 'Resume'}
          </Button>
        )}
      </div>
    </div>
  )
}
