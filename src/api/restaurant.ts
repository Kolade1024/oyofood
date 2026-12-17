import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiFile, fileUrl, form } from '../lib/api'
import { useAuthed } from '../lib/session'
import { weekDays } from '../data/mock'

interface UserDto {
  firstName: string | null
  lastName: string | null
  gender: string | null
  /** Profile picture */
  url: string | null
  fullName: string
  email: string | null
  phoneNumber: string | null
  status: string
  roles: string[]
}

interface HourDto {
  dayOfWeek: string
  openingTime: string
  closingTime: string
  isClosed: boolean
}

interface AddressDto {
  state: string
  localGovernmentArea: string | null
  addressLine: string
  landmark: string | null
  city: string | null
  country: string | null
  postalCode: string | null
  latitude: string | number | null
  longitude: string | number | null
}

const socialKeys = ['instagramUrl', 'facebookUrl', 'whatsAppUrl', 'tikTokUrl', 'twitterUrl', 'websiteUrl', 'linkedInUrl', 'youTubeUrl', 'pinterestUrl', 'snapchatUrl'] as const
export type SocialKey = (typeof socialKeys)[number]
type SocialDto = Partial<Record<SocialKey, string | null>>

export interface RestaurantDto {
  id: string
  name: string
  type: string | null
  cuisine: string | null
  phoneNumber: string | null
  description: string | null
  logoUrl: string | null
  coverImageUrl: string | null
  isCompleted: boolean
  /** Where each document is stored. Private, so they are opened with useDocument. */
  businessRegistrationCertificate: string | null
  governmentIssuedIdentification: string | null
  foodSafetyPermit: string | null
  address: AddressDto | null
  socialMedia: SocialDto | null
}

const meKey = ['me'] as const
const restaurantKey = ['restaurant'] as const

export const useMe = () => useQuery({ queryKey: meKey, queryFn: () => api<UserDto>('/users/me'), enabled: useAuthed() })
export const useRestaurant = () => useQuery({ queryKey: restaurantKey, queryFn: () => api<RestaurantDto>('/restaurants/me'), enabled: useAuthed() })

export type DocumentType = 'cac' | 'nin' | 'food-safety-permit'

/** One of the owner's own documents. `file` is where it is stored, so a new upload is read again. */
export const useDocument = (type: DocumentType, file: string) =>
  useQuery({ queryKey: ['document', type, file], queryFn: ({ signal }) => apiFile(`/restaurants/documents/${type}`, signal), staleTime: Infinity })

/** Who is signed in and which restaurant they run. Portal pages only render once both are loaded. */
export function useVendor() {
  const user = useMe().data
  const r = useRestaurant().data
  const owner = user?.fullName ?? ''
  return {
    owner,
    firstName: owner.split(' ')[0],
    role: 'Owner',
    status: user?.status ?? '',
    email: user?.email ?? '',
    brand: r?.name ?? '',
    type: r?.type ?? '',
    cuisine: r?.cuisine ?? '',
    phone: r?.phoneNumber ?? user?.phoneNumber ?? '',
    bio: r?.description ?? '',
    logo: fileUrl(r?.logoUrl),
    cover: fileUrl(r?.coverImageUrl),
    area: [r?.address?.localGovernmentArea, r?.address?.state].filter(Boolean).join(', '),
    address: [r?.address?.addressLine, r?.address?.localGovernmentArea, r?.address?.state].filter(Boolean).join(', '),
  }
}

/** The API replaces all of these at once, so the picture is sent back as it was. */
export function useUpdateMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { firstName: string; lastName: string; phoneNumber: string; gender: string }) => api('/users/me', { method: 'PUT', body: { ...v, url: qc.getQueryData<UserDto>(meKey)?.url ?? null } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: meKey }),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (p: { type: string; phoneNumber: string; description: string; logo?: File; coverImage?: File }) => api('/restaurants/profile', { method: 'PUT', body: form(p) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: restaurantKey }),
  })
}

export function useUpdateAddress() {
  const qc = useQueryClient()
  return useMutation({
    // The API replaces the whole address, so what this form doesn't show is sent back as it was.
    mutationFn: ({ saved, latitude, longitude, ...v }: { saved: AddressDto | null; state: string; localGovernmentArea: string; addressLine: string; landmark: string | null; latitude: string; longitude: string }) =>
      api('/restaurants/address', {
        method: saved ? 'PUT' : 'POST',
        body: { ...v, latitude: latitude || null, longitude: longitude || null, city: saved?.city ?? null, country: saved?.country ?? 'Nigeria', postalCode: saved?.postalCode ?? null },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: restaurantKey }),
  })
}

export function useUpdateSocial() {
  const qc = useQueryClient()
  return useMutation({
    // All links are replaced at once, so the ones the form doesn't show are sent back as they were.
    mutationFn: ({ saved, links }: { saved: SocialDto | null; links: SocialDto }) =>
      api('/restaurants/social-media', {
        method: saved ? 'PUT' : 'POST',
        body: Object.fromEntries(socialKeys.map((k) => [k, (k in links ? links[k] : saved?.[k]) ?? null])),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: restaurantKey }),
  })
}

/* ---- bank accounts withdrawals are paid into, default first ---- */

export interface PayoutBank {
  id: string
  bankName: string
  bankCode: string
  accountNumber: string
  accountName: string
  isDefault: boolean
}

const payoutKey = ['payout-banks'] as const

export const usePayoutBanks = () => useQuery({ queryKey: payoutKey, queryFn: () => api<PayoutBank[]>('/restaurants/payout-banks') })

function usePayoutChange<T>(send: (v: T) => Promise<unknown>, inlineError = false) {
  const qc = useQueryClient()
  return useMutation<unknown, Error, T>({ mutationFn: send, onSuccess: () => qc.invalidateQueries({ queryKey: payoutKey }), meta: { inlineError } })
}

export const useSavePayoutBank = () =>
  usePayoutChange(({ id, ...body }: { id?: string; bankCode: string; accountNumber: string }) => api(`/restaurants/payout-banks${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body }), true)
export const useSetDefaultPayoutBank = () => usePayoutChange((id: string) => api(`/restaurants/payout-banks/${id}/default`, { method: 'PUT' }))
export const useDeletePayoutBank = () => usePayoutChange((id: string) => api(`/restaurants/payout-banks/${id}`, { method: 'DELETE' }))

/* ---- opening hours: one entry per day, Monday first ---- */

export interface DayHours {
  open: string
  close: string
  enabled: boolean
}

const hoursKey = ['hours'] as const

const toWeek = (rows: HourDto[]): DayHours[] =>
  weekDays.map((day) => {
    const r = rows.find((x) => x.dayOfWeek === day)
    return r ? { open: r.openingTime.slice(0, 5), close: r.closingTime.slice(0, 5), enabled: !r.isClosed } : { open: '08:00', close: '22:00', enabled: false }
  })

export const useHours = () => useQuery({ queryKey: hoursKey, queryFn: async () => toWeek(await api<HourDto[]>('/restaurants/operating-hours')) })

export function useSaveHours() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (week: DayHours[]) =>
      api('/restaurants/operating-hours', {
        method: 'PUT',
        body: { operatingHours: week.map((d, i) => ({ dayOfWeek: weekDays[i], openingTime: `${d.open}:00`, closingTime: `${d.close}:00`, isClosed: !d.enabled })) },
      }),
    onSuccess: (_, week) => qc.setQueryData(hoursKey, week),
  })
}
