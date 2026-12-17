import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, fileUrl, form } from '../lib/api'
import { withViewTransition } from '../lib/viewTransition'
import type { Meal } from '../data/mock'

interface OptionGroupDto {
  id: string
  name: string
  options: { id: string; name: string; additionalPrice: number | string }[]
}

interface ItemDto {
  id: string
  name: string
  description: string
  url: string
  price: number | string
  discountPrice: number | string | null
  prepTime: number | string | null
  itemCategoryId: string
  categoryName: string | null
  isActive: boolean
  optionGroups: OptionGroupDto[] | null
}

export interface Category {
  id: string
  name: string
}

export interface AddOn {
  /** Set once the add-on is saved. */
  id?: string
  name: string
  price: number
  on: boolean
}

export interface MealInput {
  id?: string
  name: string
  description: string
  price: number
  discountPrice?: number
  prepTime: number
  categoryId: string
  image?: File
  active: boolean
  addOns: AddOn[]
}

const key = ['meals'] as const
const GROUP = 'Add-ons'

function toMeal(i: ItemDto): Meal {
  const groups = i.optionGroups ?? []
  const addOns = groups.flatMap((g) => g.options.map((o) => ({ id: o.id, name: o.name, price: Number(o.additionalPrice), on: true })))
  return {
    id: i.id,
    name: i.name,
    description: i.description,
    price: Number(i.price),
    discountPrice: Number(i.discountPrice) || undefined,
    category: i.categoryName ?? '',
    categoryId: i.itemCategoryId,
    prepMins: Number(i.prepTime) || 0,
    prepTime: i.prepTime ? `${i.prepTime} mins` : '',
    options: addOns.length ? `${addOns.length} add-on${addOns.length > 1 ? 's' : ''}` : 'No add-ons',
    addOns,
    addOnGroupId: groups[0]?.id,
    available: i.isActive,
    image: fileUrl(i.url) ?? '',
  }
}

/** This list comes without page totals, so it is read until a page is not full. */
async function fetchMeals() {
  const size = 100
  const all: ItemDto[] = []
  for (let page = 1; page <= 10; page++) {
    const rows = await api<ItemDto[]>(`/restaurants/items?page=${page}&per_page=${size}`)
    all.push(...rows)
    if (rows.length < size) break
  }
  return all.map(toMeal)
}

export const useMeals = () => useQuery({ queryKey: key, queryFn: fetchMeals })

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api<(Category & { displayOrder: number | string })[]>('/categories')).sort((a, b) => Number(a.displayOrder) - Number(b.displayOrder)),
    staleTime: 5 * 60_000,
  })

const body = (m: Omit<MealInput, 'addOns'>) => ({
  name: m.name,
  description: m.description,
  image: m.image,
  price: m.price,
  discountPrice: m.discountPrice,
  prepTime: m.prepTime,
  itemCategoryId: m.categoryId,
  isActive: m.active,
})

export function useSaveMeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ input, saved }: { input: MealInput; saved?: Meal }) => {
      const chosen = input.addOns.filter((a) => a.on)
      if (!saved) {
        const groups = chosen.length
          ? JSON.stringify([
              { name: GROUP, displayOrder: 1, isRequired: false, isActive: true, selectionType: 'Multiple', options: chosen.map((a) => ({ name: a.name, additionalPrice: a.price })) },
            ])
          : undefined
        await api('/restaurants/items', { method: 'POST', body: form({ ...body(input), optionGroupsJson: groups }) })
        return
      }

      await api(`/items/${saved.id}`, { method: 'PUT', body: form(body(input)) })

      // Add-ons of an existing item have their own endpoints: send only what changed.
      const removed = input.addOns.filter((a) => a.id && !a.on)
      const added = chosen.filter((a) => !a.id)
      for (const a of removed) await api(`/items/options/${a.id}`, { method: 'DELETE' })
      if (added.length === 0) return
      const groupId =
        saved.addOnGroupId ??
        (
          await api<OptionGroupDto>('/items/option-groups', {
            method: 'POST',
            body: { itemId: saved.id, name: GROUP, displayOrder: 1, isRequired: false, isActive: true, selectionType: 'Multiple' },
          })
        ).id
      for (const a of added) await api('/items/options', { method: 'POST', body: { itemOptionGroupId: groupId, name: a.name, additionalPrice: a.price } })
    },
    // Also after a failure: part of an edit may already be saved.
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}

export function useToggleMeal() {
  const qc = useQueryClient()
  const set = (id: string, available: boolean) => qc.setQueryData<Meal[]>(key, (ms) => ms?.map((m) => (m.id === id ? { ...m, available } : m)))
  return useMutation({
    mutationFn: (m: Meal) =>
      api(`/items/${m.id}`, {
        method: 'PUT',
        body: form(
          body({ name: m.name, description: m.description, price: m.price, discountPrice: m.discountPrice, prepTime: m.prepMins, categoryId: m.categoryId, active: !m.available }),
        ),
      }),
    onMutate: async (m) => {
      await qc.cancelQueries({ queryKey: key })
      set(m.id, !m.available)
    },
    onError: (_e, m) => set(m.id, m.available),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}

export function useDeleteMeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/items/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => withViewTransition(() => qc.setQueryData<Meal[]>(key, (ms) => ms?.filter((m) => m.id !== id))),
  })
}
