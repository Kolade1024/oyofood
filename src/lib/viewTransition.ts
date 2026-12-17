import type { CSSProperties } from 'react'

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => Promise<void>) => unknown }

/**
 * Runs an update to loaded data inside a View Transition so list cards that carry
 * `listCard()` slide into their new place. Falls back to a plain update when unsupported
 * or when the user prefers reduced motion.
 */
export function withViewTransition(update: () => void) {
  const doc = document as ViewTransitionDocument
  if (!doc.startViewTransition || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  doc.startViewTransition(async () => {
    update()
    // TanStack Query tells React on the next tick; wait for that render before the snapshot.
    await new Promise((r) => setTimeout(r, 32))
  })
}

/** Style that names a card for view transitions. `id` must be unique on the page. */
export const listCard = (id: string) =>
  ({ viewTransitionName: `card-${id.replace(/[^\w-]/g, '')}`, viewTransitionClass: 'list-card' }) as CSSProperties
