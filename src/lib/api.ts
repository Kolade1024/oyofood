import { getTokens, setTokens } from './session'
import type { Tokens } from './session'

const ORIGIN: string = import.meta.env.VITE_API_ORIGIN ?? ''
/** In development requests stay on this origin and Vite proxies them. */
const BASE = (import.meta.env.DEV ? '' : ORIGIN) + '/api/v1'

const UNREACHABLE = "Can't reach OYO Food. Check your internet connection and try again."

export class ApiError extends Error {
  /** 0 when the server could not be reached. */
  status: number
  /** Messages per request field, with camelCase keys. */
  fields: Record<string, string[]>

  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** FormData is sent as multipart, anything else as JSON. */
  body?: unknown
  signal?: AbortSignal
}

async function request<T>(path: string, { method = 'GET', body, signal }: Options, token?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const multipart = body instanceof FormData
  if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(BASE + path, { method, headers, signal, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new ApiError(0, UNREACHABLE)
  }

  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; detail?: string; errors?: Record<string, string[]>; data?: T } | null
  if (!res.ok || json?.success === false) throw toError(res.status, json)
  return json?.data as T
}

function toError(status: number, json: { message?: string; detail?: string; errors?: Record<string, string[]> } | null) {
  const fields: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(json?.errors ?? {})) fields[k.charAt(0).toLowerCase() + k.slice(1)] = Array.isArray(v) ? v : [String(v)]
  const message =
    Object.values(fields)[0]?.[0] ??
    json?.message ??
    json?.detail ??
    (status === 401
      ? 'Your session has ended. Log in again.'
      : status === 403
        ? "Your account doesn't have access to this."
        : 'Something went wrong on our side. Please try again.')
  return new ApiError(status, message, fields)
}

/**
 * Swaps an expired token pair for a new one. Refresh tokens work once, so the lock makes
 * sure only one request, in any tab, uses it; the others pick up the pair it stored.
 */
function refresh(expired: string): Promise<string> {
  return navigator.locks.request('oyo.refresh', async () => {
    const current = getTokens()
    if (!current) throw new ApiError(401, 'Your session has ended. Log in again.')
    if (current.accessToken !== expired) return current.accessToken
    try {
      const next = await request<Tokens>('/auth/refresh-token', { method: 'POST', body: current })
      setTokens(next)
      return next.accessToken
    } catch (e) {
      if (e instanceof ApiError && (e.status === 400 || e.status === 401)) {
        setTokens(null)
        throw new ApiError(401, 'Your session has ended. Log in again.')
      }
      throw e
    }
  })
}

/** Calls the API and returns the `data` part of its answer. Throws ApiError on failure. */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const token = getTokens()?.accessToken
  try {
    return await request<T>(path, options, token)
  } catch (e) {
    if (!token || !(e instanceof ApiError) || e.status !== 401) throw e
    return request<T>(path, options, await refresh(token))
  }
}

/** Reads a private file, which a plain link can't do because it needs the access token. */
export async function apiFile(path: string, signal?: AbortSignal, retry = true): Promise<Blob> {
  const token = getTokens()?.accessToken ?? ''
  let res: Response
  try {
    res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${token}` }, signal })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new ApiError(0, UNREACHABLE)
  }
  if (res.status === 401 && retry) {
    await refresh(token)
    return apiFile(path, signal, false)
  }
  if (!res.ok) throw toError(res.status, await res.json().catch(() => null))
  return res.blob()
}

/** Multipart body without the empty values. */
export function form(values: Record<string, string | number | boolean | File | null | undefined>) {
  const f = new FormData()
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null || v === '') continue
    f.append(k, v instanceof File ? v : String(v))
  }
  return f
}

/** Uploaded files may come back as a full URL or as a path on the API host. */
export const fileUrl = (url: string | null | undefined) => (!url ? undefined : /^(https?:|data:|blob:)/.test(url) ? url : `${ORIGIN}/${url.replace(/^\//, '')}`)

/** The API sends UTC times, sometimes without saying so. */
export const parseDate = (s: string) => new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(s) ? s : s + 'Z')

/** Nigerian number typed with or without the leading 0 or 234, as +234XXXXXXXXXX. */
export const toPhone = (s: string) => '+234' + s.replace(/\D/g, '').replace(/^(234|0)/, '')
