import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '../lib/api'
import { useAuthed } from '../lib/session'
import { initialReviews } from '../data/mock'
import type { Review } from '../data/mock'

export type Lang = 'en' | 'yo'

interface Toast {
  id: number
  message: string
  tone: 'ok' | 'bad' | 'info'
}

interface AppState {
  lang: Lang
  setLang: (l: Lang) => void
  storeOpen: boolean
  setStoreOpen: (v: boolean) => void
  resetEmail: string
  setResetEmail: (e: string) => void

  reviews: Review[]
  replyToReview: (id: string, text: string) => void

  toasts: Toast[]
  notify: (message: string, tone?: Toast['tone']) => void
  dismiss: (id: number) => void
}

const Ctx = createContext<AppState | null>(null)

let toastId = 0

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en')
  const [storeOpen, setStoreOpen] = useState(true)
  const authed = useAuthed()
  const [resetEmail, setResetEmail] = useState('')
  const [reviews, setReviews] = useState<Review[]>(initialReviews)
  const [toasts, setToasts] = useState<Toast[]>([])

  const notify = useCallback((message: string, tone: Toast['tone'] = 'ok') => {
    const id = ++toastId
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const [queryClient] = useState(
    () =>
      new QueryClient({
        // Every failed action says so. Forms that show their own error opt out with meta.inlineError.
        mutationCache: new MutationCache({
          onError: (error, _vars, _ctx, mutation) => {
            if (!mutation.meta?.inlineError) notify(error.message, 'bad')
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // Asking again only helps when the server or the connection was the problem.
            retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
          },
        },
      }),
  )

  // Nothing of one account may be left for the next one.
  useEffect(() => {
    if (!authed) queryClient.clear()
  }, [authed, queryClient])

  const value = useMemo<AppState>(
    () => ({
      lang,
      setLang,
      storeOpen,
      setStoreOpen,
      resetEmail,
      setResetEmail,
      reviews,
      replyToReview: (id, text) =>
        setReviews((rs) => rs.map((r) => (r.id === id ? { ...r, reply: { text, when: 'Just now' } } : r))),
      toasts,
      notify,
      dismiss,
    }),
    [lang, storeOpen, resetEmail, reviews, toasts, notify, dismiss],
  )

  return (
    <QueryClientProvider client={queryClient}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </QueryClientProvider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside AppProvider')
  return v
}
