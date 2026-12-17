import { useSyncExternalStore } from 'react'

export interface Tokens {
  accessToken: string
  refreshToken: string
}

const KEY = 'oyo.session'
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

// Signing in or out in one tab is followed by the others.
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === null) emit()
})

export function getTokens(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Tokens | null
  } catch {
    return null
  }
}

export function setTokens(tokens: Tokens | null) {
  if (tokens) localStorage.setItem(KEY, JSON.stringify({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }))
  else localStorage.removeItem(KEY)
  emit()
}

export const useAuthed = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => localStorage.getItem(KEY) !== null,
  )
