import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, parseDate } from '../lib/api'
import { withViewTransition } from '../lib/viewTransition'
import { naira } from '../lib/format'
import type { Promotion } from '../data/mock'

export interface PromotionInput {
  name: string
  couponVoucherCode: string
  itemCategoryId: string | null
  discountType: 'Percentage' | 'FixedAmount'
  discountValue: number
  minimumOrderRequirement: number
  maxRedemptionsBudget: number
  startDate: string
  endDate: string
  isActive: boolean
}

type PromotionDto = { [K in keyof PromotionInput]: PromotionInput[K] extends number ? number | string : PromotionInput[K] } & { id: string; categoryName: string | null }

const key = ['promotions'] as const

const day = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

function toPromotion(p: PromotionDto): Promotion {
  const start = parseDate(p.startDate)
  const end = parseDate(p.endDate)
  const now = new Date()
  const value = Number(p.discountValue)
  const min = Number(p.minimumOrderRequirement)
  const status = end < now ? 'expired' : p.isActive && start <= now ? 'active' : 'scheduled'
  const input: PromotionInput = {
    name: p.name,
    couponVoucherCode: p.couponVoucherCode,
    itemCategoryId: p.itemCategoryId,
    discountType: p.discountType,
    discountValue: value,
    minimumOrderRequirement: min,
    maxRedemptionsBudget: Number(p.maxRedemptionsBudget),
    startDate: p.startDate,
    endDate: p.endDate,
    isActive: p.isActive,
  }
  return {
    id: p.id,
    name: p.name,
    code: p.couponVoucherCode,
    description:
      (p.discountType === 'Percentage' ? `${value}% off` : `${naira(value)} off`) +
      ` ${p.categoryName ? `on ${p.categoryName}` : 'on all orders'}${min > 0 ? ` with a minimum order of ${naira(min)}` : ''}.`,
    cap: input.maxRedemptionsBudget || undefined,
    period: `${day(start)} - ${day(end)}`,
    eligible: `Eligible: ${p.categoryName ?? 'Entire store menu'}`,
    status,
    on: p.isActive,
    input,
  }
}

async function fetchPromotions() {
  const page = (n: number) => api<{ data: PromotionDto[]; meta: { last_page: number | string } }>(`/restaurants/promotions?page=${n}&per_page=100`)
  const first = await page(1)
  const rest = await Promise.all(Array.from({ length: Math.min(Number(first.meta.last_page) || 1, 5) - 1 }, (_, i) => page(i + 2)))
  return [first, ...rest].flatMap((p) => p.data).map(toPromotion)
}

export const usePromotions = () => useQuery({ queryKey: key, queryFn: fetchPromotions })

export function useCreatePromotion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: PromotionInput) => toPromotion(await api<PromotionDto>('/restaurants/promotions', { method: 'POST', body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  })
}

/** Pause or resume: the API takes the whole promotion back with `isActive` flipped. */
export function useTogglePromotion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: Promotion) =>
      toPromotion(await api<PromotionDto>(`/restaurants/promotions/${p.id}`, { method: 'PUT', body: { ...p.input, isActive: !p.on } })),
    onSuccess: (next) => withViewTransition(() => qc.setQueryData<Promotion[]>(key, (ps) => ps?.map((p) => (p.id === next.id ? next : p)))),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}

export function useDeletePromotion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/restaurants/promotions/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => withViewTransition(() => qc.setQueryData<Promotion[]>(key, (ps) => ps?.filter((p) => p.id !== id))),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}
