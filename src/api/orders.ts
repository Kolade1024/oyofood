import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, parseDate } from '../lib/api'
import { useAuthed } from '../lib/session'
import { withViewTransition } from '../lib/viewTransition'
import type { Order, OrderStatus } from '../data/mock'

type ApiStatus = 'Pending' | 'Accepted' | 'Preparing' | 'ReadyForPickup' | 'OutForDelivery' | 'Delivered' | 'Cancelled'

interface OrderDto {
  id: string
  customerName: string
  customerPhone: string | null
  status: ApiStatus
  deliveryAddress: string
  totalPrice: number | string
  items: { itemName: string; quantity: number | string; price: number | string; optionGroups: { name: string; options: { name: string }[] }[] }[]
  createdAt: string
}

interface Page<T> {
  data: T[]
  meta: { last_page: number | string }
}

/* The API is stricter than the kitchen: "accepted" and "preparing" are one column here,
 * and once a rider has the food the kitchen is done with it. */
const statusMap: Record<ApiStatus, OrderStatus> = {
  Pending: 'incoming',
  Accepted: 'prep',
  Preparing: 'prep',
  ReadyForPickup: 'ready',
  OutForDelivery: 'completed',
  Delivered: 'completed',
  Cancelled: 'cancelled',
}

/* ---- cook timers: the API has no prep time, so they live on this device ---- */

const PREP_KEY = 'oyo.prep'
type Timers = Record<string, { mins: number; from: number }>

function timers(): Timers {
  try {
    return JSON.parse(localStorage.getItem(PREP_KEY) ?? '{}') as Timers
  } catch {
    return {}
  }
}

function startTimer(uuid: string, mins: number) {
  const dayAgo = Date.now() - 86_400_000
  const recent = Object.entries(timers()).filter(([, t]) => t.from > dayAgo)
  localStorage.setItem(PREP_KEY, JSON.stringify({ ...Object.fromEntries(recent), [uuid]: { mins, from: Date.now() } }))
}

const minutesSince = (ms: number) => Math.max(0, Math.floor((Date.now() - ms) / 60_000))

function toOrder(o: OrderDto): Order {
  const placed = parseDate(o.createdAt)
  const today = placed.toDateString() === new Date().toDateString()
  const time = placed.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
  const timer = timers()[o.id]
  return {
    uuid: o.id,
    id: 'OYO-' + o.id.slice(0, 8).toUpperCase(),
    customer: o.customerName,
    phone: o.customerPhone ?? '',
    address: o.deliveryAddress,
    items: o.items.map((i) => ({
      qty: Number(i.quantity),
      name: i.itemName,
      price: Number(i.price),
      detail: i.optionGroups.map((g) => `${g.name}: ${g.options.map((x) => x.name).join(', ')}`).join(' • ') || undefined,
    })),
    total: Number(o.totalPrice),
    status: statusMap[o.status],
    cooking: o.status === 'Preparing',
    createdAt: placed.getTime(),
    placedAt: today ? `today at ${time}` : `${placed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} at ${time}`,
    minsAgo: minutesSince(placed.getTime()),
    ...(timer && { prepMins: timer.mins, prepLeft: Math.max(0, timer.mins - minutesSince(timer.from)) }),
  }
}

const key = ['orders'] as const
const MAX_PAGES = 5

async function fetchOrders(): Promise<OrderDto[]> {
  const page = (n: number) => api<Page<OrderDto>>(`/restaurants/orders?page=${n}&per_page=100`)
  const first = await page(1)
  const last = Math.min(Number(first.meta.last_page) || 1, MAX_PAGES)
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => page(i + 2)))
  return [first, ...rest].flatMap((p) => p.data).sort((a, b) => +parseDate(b.createdAt) - +parseDate(a.createdAt))
}

const none: Order[] = []

/** Newest first. Asks again every 15 seconds, also in a background tab, because the API has no live feed. */
export function useOrders() {
  const q = useQuery({
    queryKey: key,
    queryFn: fetchOrders,
    select: (rows) => rows.map(toOrder),
    enabled: useAuthed(),
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
  })
  return { ...q, orders: q.data ?? none }
}

export type OrderAction = 'accept' | 'ready' | 'reject'

/** Moves an order along. The API wants every status in turn, so some actions are two calls. */
export function useOrderAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ order, action, mins = 20 }: { order: Order; action: OrderAction; mins?: number }) => {
      const set = (status: ApiStatus) => api<OrderDto>(`/restaurants/orders/${order.uuid}/status`, { method: 'PATCH', body: { status } })
      if (action === 'reject') return set('Cancelled')
      if (action === 'ready') {
        if (!order.cooking) await set('Preparing')
        return set('ReadyForPickup')
      }
      const accepted = await set('Accepted')
      startTimer(order.uuid, mins)
      // The order is accepted either way; "ready" sends this step again if it fails here.
      return set('Preparing').catch(() => accepted)
    },
    onSuccess: (dto) => withViewTransition(() => qc.setQueryData<OrderDto[]>(key, (rows) => rows?.map((r) => (r.id === dto.id ? dto : r)))),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}
