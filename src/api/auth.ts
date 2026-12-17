import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, form, toPhone } from '../lib/api'
import { setTokens } from '../lib/session'
import type { Tokens } from '../lib/session'

export function useLogin() {
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => api<Tokens & { fullName: string }>('/auth/login', { method: 'POST', body }),
    onSuccess: setTokens,
    meta: { inlineError: true },
  })
}

/** Ends the session on this device even when the API can't be reached. */
export async function logout() {
  const done = api('/auth/logout', { method: 'POST' }).catch(() => undefined)
  await Promise.race([done, new Promise((r) => setTimeout(r, 1500))])
  setTokens(null)
}

/* ---- sign up: the API takes it in four steps, each saved as the owner goes ---- */

function useSignupStep<T>(send: (values: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation<unknown, Error, T>({
    mutationFn: send,
    // waits for the saved restaurant, so the next page opens knowing this one is done
    onSuccess: () => qc.invalidateQueries({ queryKey: ['restaurant'] }),
    meta: { inlineError: true },
  })
}

export const useRegister = () =>
  useSignupStep(async (v: { fullName: string; restaurantName: string; email: string; phoneNumber: string; password: string }) => {
    const tokens = await api<Tokens>('/auth/register/restaurant', {
      method: 'POST',
      body: {
        fullName: v.fullName.trim().replace(/\s+/g, ' '),
        restaurantName: v.restaurantName.trim(),
        email: v.email.trim(),
        phoneNumber: toPhone(v.phoneNumber),
        password: v.password,
        confirmPassword: v.password,
      },
    })
    setTokens(tokens)
  })

export const useSaveDetails = () =>
  useSignupStep((v: { type: string; cuisine: string; description: string; phoneNumber?: string; logo?: File }) =>
    api('/restaurants/onboarding/details', { method: 'PUT', body: form({ ...v, description: v.description.trim() }) }),
  )

export const useSaveAddress = () =>
  useSignupStep((v: { state: string; localGovernmentArea: string; address: string; landmark: string; latitude: string; longitude: string }) =>
    api('/restaurants/onboarding/address', { method: 'PUT', body: { ...v, address: v.address.trim(), landmark: v.landmark.trim() || null } }),
  )

export const useSubmitVerification = () =>
  useSignupStep(({ cac, nin, foodSafetyPermit, bankCode, accountNumber }: { cac?: File; nin?: File; foodSafetyPermit?: File; bankCode: string; accountNumber: string }) =>
    api('/restaurants/onboarding/verification', { method: 'POST', body: form({ cac, nin, foodSafetyPermit, bankCode, accountNumber }) }),
  )

/* ---- lookups used while signing up ---- */

export const useLgas = (state: string) =>
  useQuery({
    queryKey: ['lgas', state],
    queryFn: async () => (await api<{ localGovernmentAreas: string[] }>(`/cities/states/${encodeURIComponent(state)}/lgas`)).localGovernmentAreas,
    enabled: !!state,
    staleTime: Infinity,
  })

export const useBanks = () =>
  useQuery({
    queryKey: ['banks'],
    queryFn: async () => (await api<{ name: string; code: string }[]>('/banks')).map((b) => ({ value: b.code, label: b.name })),
    staleTime: Infinity,
  })

export const useBankAccount = (bankCode: string, accountNumber: string) =>
  useQuery({
    queryKey: ['bank-account', bankCode, accountNumber],
    queryFn: ({ signal }) =>
      api<{ accountName: string }>(`/banks/resolve?${new URLSearchParams({ account_number: accountNumber, bank_code: bankCode })}`, { signal }),
    enabled: !!bankCode && accountNumber.length === 10,
    staleTime: Infinity,
    retry: false,
  })
