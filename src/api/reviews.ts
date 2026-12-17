import { useQuery } from '@tanstack/react-query'
import { api, parseDate } from '../lib/api'
import { useMeals } from './menu'

interface Page<T> {
  data: T[]
  meta: { total: number | string }
}
interface RatingDto {
  itemId: string
  userId: string
  rating: number | string
}
interface ReviewDto {
  id: string
  itemId: string
  userId: string
  userName: string | null
  comment: string
  createdAt: string
}

export interface Review {
  id: string
  name: string
  meal: string
  /** Not every customer who writes also gives stars. */
  rating?: number
  text: string
  at: Date
}

/** Ratings and reviews are stored per dish, so each dish is asked for its latest 100 and they are put together here. */
export function useReviews() {
  const { data: meals, isError, refetch } = useMeals()
  const query = useQuery({
    queryKey: ['reviews', meals?.map((m) => m.id)],
    enabled: !!meals,
    queryFn: async () => {
      const perMeal = await Promise.all(
        meals!.map(async (m) => {
          const [ratings, reviews] = await Promise.all([
            api<Page<RatingDto>>(`/items/${m.id}/ratings?page=1&per_page=100`),
            api<Page<ReviewDto>>(`/items/${m.id}/reviews?page=1&per_page=100`),
          ])
          const stars = new Map(ratings.data.map((r) => [r.userId, Number(r.rating)]))
          const total = Number(ratings.meta.total)
          let sum = ratings.data.reduce((n, r) => n + Number(r.rating), 0)
          if (total > ratings.data.length) sum = Number((await api<{ averageRating: number | string }>(`/items/${m.id}/ratings/summary`)).averageRating) * total
          return {
            stars: [...stars.values()],
            total,
            sum,
            reviews: reviews.data.map((r): Review => ({ id: r.id, name: r.userName ?? 'A customer', meal: m.name, rating: stars.get(r.userId), text: r.comment, at: parseDate(r.createdAt) })),
          }
        }),
      )
      const total = perMeal.reduce((n, m) => n + m.total, 0)
      const stars = perMeal.flatMap((m) => m.stars)
      return {
        total,
        average: total ? perMeal.reduce((n, m) => n + m.sum, 0) / total : undefined,
        counts: [5, 4, 3, 2, 1].map((n) => ({ stars: n, count: stars.filter((s) => s === n).length })),
        reviews: perMeal.flatMap((m) => m.reviews).sort((a, b) => b.at.getTime() - a.at.getTime()),
      }
    },
  })
  return { data: query.data, isError: isError || query.isError, refetch: () => void (isError ? refetch() : query.refetch()) }
}
