import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Bell, Download, Plus, ReceiptText, Search, TrendingUp } from 'lucide-react'
import { OrderStatusBadge } from '../../components/OrderStatusBadge'
import { Badge, Button, Card, CardHeader, EmptyState, PageBody, PageHeader, Table, Tabs, Td, Th, Tr } from '../../components/ui'
import { ChartTooltip, axisTick, chartColors } from '../../components/charts'
import { useApp } from '../../context/AppContext'
import { useOrderAction, useOrders } from '../../api/orders'
import { useVendor } from '../../api/restaurant'
import { hourlySales, topMeals, weeklySales } from '../../data/mock'
import { naira } from '../../lib/format'

/** Figure with its 3D illustration, as in the dashboard design. */
function KpiCard({ img, label, value, delta, hint }: { img: string; label: string; value: string; delta?: string; hint?: string }) {
  return (
    <Card className="group flex items-center gap-5 p-6 sm:gap-7 sm:px-7">
      <span className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_55%,#fde3bf,#fff3e0_70%)]">
        <img
          src={img}
          alt=""
          width={64}
          height={60}
          className="h-auto w-16 transition-[translate] duration-300 ease-snappy motion-safe:group-hover:-translate-y-0.5"
        />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] text-muted">{label}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
        {(delta || hint) && (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
            {delta && (
              <span className="inline-flex items-center gap-1 font-medium text-ok-fg tabular-nums">
                <TrendingUp size={14} /> {delta}
              </span>
            )}
            {hint}
          </p>
        )}
      </div>
    </Card>
  )
}

const squareBtn =
  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-white text-gray-700 shadow-[0_1px_2px_oklch(0_0_0/0.04)] transition-[background-color,border-color,scale] duration-150 hover:border-subtle hover:bg-canvas motion-safe:active:scale-[0.96]'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const nav = useNavigate()
  const { notify } = useApp()
  const vendor = useVendor()
  const { orders, isPending, error } = useOrders()
  const action = useOrderAction()
  const [range, setRange] = useState<'hourly' | 'weekly'>('hourly')

  const incoming = orders.filter((o) => o.status === 'incoming')
  const prep = orders.filter((o) => o.status === 'prep')
  const ready = orders.filter((o) => o.status === 'ready')
  const todays = orders.filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).toDateString() === new Date().toDateString())
  const revenue = todays.reduce((s, o) => s + o.total, 0)
  const figure = (v: string) => (isPending || (error && orders.length === 0) ? '-' : v)
  const queue = [...incoming.slice(0, 2), ...prep.slice(0, 1), ...ready.slice(0, 1)]

  const exportReport = () => {
    const rows = [['Order ID', 'Customer', 'Items', 'Amount', 'Status']]
    orders.forEach((o) =>
      rows.push([o.id, o.customer, o.items.map((i) => `${i.qty}x ${i.name}`).join('; '), String(o.total), o.status]),
    )
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `oyo-daily-report-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    notify('Daily report downloaded')
  }

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${vendor.firstName}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {vendor.brand}
            <span aria-hidden className="text-subtle">
              ·
            </span>
            {today}
            {vendor.status === 'PendingVerification' ? (
              <Badge tone="brand" className="ml-1">
                Pending verification
              </Badge>
            ) : (
              vendor.status === 'Active' && (
                <Badge tone="ok" className="ml-1">
                  Verified
                </Badge>
              )
            )}
          </span>
        }
        actions={
          <>
            <button type="button" aria-label="Search orders" title="Search orders" className={squareBtn} onClick={() => nav('/orders?search=1')}>
              <Search size={18} />
            </button>
            <button
              type="button"
              aria-label={incoming.length ? `Notifications, ${incoming.length} new orders` : 'Notifications'}
              title="Notifications"
              className={squareBtn}
              onClick={() => nav('/orders')}
            >
              <Bell size={18} />
              {incoming.length > 0 && <span aria-hidden className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand ring-2 ring-white" />}
            </button>
            <Button variant="secondary" icon={<Download size={16} />} onClick={exportReport}>
              Export report
            </Button>
            <Button icon={<Plus size={16} />} onClick={() => nav('/menu?add=1')}>
              Add meal
            </Button>
          </>
        }
      />

      <PageBody>
        {incoming.length > 0 && (
          <div className="flex items-center gap-4 rounded-xl border border-brand-100 bg-brand-50 py-3.5 pl-4 pr-4 sm:pl-5">
            <span aria-hidden className="text-[28px] leading-none">
              🍔
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {incoming.length} new {incoming.length === 1 ? 'order' : 'orders'} waiting
              </p>
            </div>
            <Button size="sm" onClick={() => nav('/orders')}>
              Review orders
            </Button>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          <KpiCard img="/images/kpi/revenue.png" label="Revenue today" value={figure(naira(revenue))} />
          <KpiCard img="/images/kpi/orders.png" label="Orders today" value={figure(String(todays.length))} hint={`${incoming.length} incoming now`} />
          <KpiCard img="/images/kpi/kitchen.png" label="Kitchen queue" value={figure(`${prep.length + incoming.length} active`)} hint={`${ready.length} ready for pickup`} />
          <KpiCard img="/images/kpi/aov.png" label="Avg. order value" value={figure(todays.length ? naira(Math.round(revenue / todays.length)) : naira(0))} hint="today" />
        </div>

        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <Card className="p-5">
            <CardHeader
              title="Sales"
              description={range === 'hourly' ? 'Today · peak lunch rush 1:00–3:00 PM' : 'This week'}
              action={
                <Tabs
                  style="segmented"
                  label="Sales range"
                  value={range}
                  onChange={setRange}
                  tabs={[
                    { id: 'hourly', label: 'Today' },
                    { id: 'weekly', label: 'Week' },
                  ]}
                />
              }
            />
            <div className="mt-5 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={range === 'hourly' ? hourlySales : weeklySales} margin={{ left: -8, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chartColors.brand} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={chartColors.brand} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={chartColors.grid} />
                  <XAxis dataKey="t" tickLine={false} axisLine={false} tick={axisTick} dy={6} />
                  <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => `₦${v / 1000}k`} />
                  <Tooltip content={<ChartTooltip format={(v) => naira(v)} />} cursor={{ stroke: chartColors.grid, strokeWidth: 1 }} />
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke={chartColors.brand}
                    strokeWidth={2}
                    fill="url(#salesFill)"
                    activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                    animationDuration={500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-4 border-t border-line pt-4 text-[13px] text-muted">
              Avg. kitchen turnaround <span className="font-medium text-ink tabular-nums">18 mins</span>
            </p>
          </Card>

          <Card className="flex flex-col p-5">
            <CardHeader
              title="Top sellers"
              description="Last 7 days"
              action={
                <Button variant="secondary" size="sm" className="border-ink!" onClick={() => nav('/menu')}>
                  View menu
                </Button>
              }
            />
            <ol className="mt-3 flex-1 divide-y divide-line">
              {topMeals.map((m, i) => (
                <li key={m.name} className="flex items-center gap-3 py-3">
                  <span className="w-5 shrink-0 text-center text-[13px] font-medium text-muted tabular-nums">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-muted tabular-nums">
                      {m.orders} · {naira(m.revenue)}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-ok-fg tabular-nums">+{m.growth}%</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 border-t border-line pt-3 text-xs text-muted">98.2% positive customer satisfaction</p>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardHeader
            className="p-5"
            title="Kitchen queue"
            action={
              <Button variant="secondary" size="sm" className="border-ink!" onClick={() => nav('/orders')}>
                All orders
              </Button>
            }
          />
          <Table minWidth={860}>
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Items</Th>
                <Th align="right">Amount</Th>
                <Th>Status</Th>
                <Th align="right">
                  <span className="sr-only">Action</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {queue.map((o) => (
                <Tr key={o.id}>
                  <Td className="font-medium tabular-nums">#{o.id}</Td>
                  <Td>
                    <p className="font-medium">{o.customer}</p>
                    <p className="text-xs text-muted tabular-nums">{o.phone}</p>
                  </Td>
                  <Td className="max-w-[240px]">
                    <p className="truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
                  </Td>
                  <Td align="right" className="font-medium tabular-nums">
                    {naira(o.total)}
                  </Td>
                  <Td>
                    <OrderStatusBadge order={o} />
                  </Td>
                  <Td align="right">
                    {o.status === 'incoming' && (
                      <Button
                        size="sm"
                        className="w-28"
                        loading={action.isPending && action.variables.order.uuid === o.uuid}
                        onClick={() => action.mutate({ order: o, action: 'accept' }, { onSuccess: () => notify(`#${o.id} accepted and sent to the kitchen`) })}
                      >
                        Accept
                      </Button>
                    )}
                    {o.status === 'prep' && (
                      <Button
                        variant="success"
                        size="sm"
                        className="w-28"
                        loading={action.isPending && action.variables.order.uuid === o.uuid}
                        onClick={() => action.mutate({ order: o, action: 'ready' }, { onSuccess: () => notify(`#${o.id} marked ready for pickup`) })}
                      >
                        Mark ready
                      </Button>
                    )}
                    {o.status === 'ready' && (
                      <Button variant="secondary" size="sm" className="w-28" onClick={() => nav('/orders?tab=ready')}>
                        View
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
              {queue.length === 0 && !isPending && (
                <tr>
                  <td colSpan={6} className="p-5">
                    <EmptyState
                      icon={<ReceiptText size={18} />}
                      title={error ? "Orders couldn't load" : 'Kitchen queue is clear'}
                      description={error ? error.message : 'New orders will appear here as customers place them.'}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>
      </PageBody>
    </>
  )
}
