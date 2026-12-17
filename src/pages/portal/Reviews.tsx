import { useState } from 'react'
import { MessagesSquare, TriangleAlert } from 'lucide-react'
import { Avatar, Button, Card, EmptyState, Meter, PageBody, PageHeader, Skeleton, Stars, Tabs } from '../../components/ui'
import { Select } from '../../components/Select'
import { useReviews } from '../../api/reviews'
import type { Review } from '../../api/reviews'

type Filter = 'all' | 'high' | 'low'
const inFilter: Record<Filter, (r: Review) => boolean> = {
  all: () => true,
  high: (r) => (r.rating ?? 0) >= 4,
  low: (r) => r.rating !== undefined && r.rating <= 3,
}

export default function Reviews() {
  const { data, isError, refetch } = useReviews()
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<'recent' | 'high' | 'low'>('recent')

  const all = data?.reviews ?? []
  const count = (f: Filter) => all.filter(inFilter[f]).length
  // reviews without stars go last when sorting by rating
  const list = all.filter(inFilter[filter])
  if (sort === 'high') list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  if (sort === 'low') list.sort((a, b) => (a.rating ?? 6) - (b.rating ?? 6))
  const most = Math.max(1, ...(data?.counts.map((c) => c.count) ?? []))

  return (
    <>
      <PageHeader title="Reviews" subtitle="What customers say about your dishes." />

      <PageBody>
        {isError ? (
          <EmptyState
            icon={<TriangleAlert size={18} />}
            title="Your reviews couldn't load"
            action={
              <Button size="sm" variant="secondary" onClick={refetch}>
                Try again
              </Button>
            }
          />
        ) : !data ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading reviews">
            <Skeleton className="h-44 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
        ) : !data.total && !all.length ? (
          <EmptyState icon={<MessagesSquare size={18} />} title="No reviews yet" description="Customers can rate and review each dish after their order is delivered." />
        ) : (
          <>
            <Card className="grid gap-6 p-5 md:grid-cols-[220px_1fr]">
              <div className="md:border-r md:border-line md:pr-6">
                <p className="text-[13px] font-medium text-muted">Average rating</p>
                <p className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight tabular-nums">{data.average?.toFixed(1) ?? '–'}</span>
                  <span className="text-sm text-muted">/ 5</span>
                </p>
                {data.average !== undefined && (
                  <div className="mt-2">
                    <Stars value={data.average} size={18} />
                  </div>
                )}
                <p className="mt-3 text-[13px] text-muted">
                  {data.total.toLocaleString('en-NG')} {data.total === 1 ? 'rating' : 'ratings'}, {all.length.toLocaleString('en-NG')} written
                </p>
              </div>

              <div>
                <ul className="space-y-2" aria-label="Ratings by stars">
                {data.counts.map((r) => (
                  <li key={r.stars} className="flex items-center gap-3 text-[13px]">
                    <span className="w-10 shrink-0 tabular-nums text-gray-700">{r.stars} ★</span>
                    <Meter value={(r.count / most) * 100} tone={r.stars >= 3 ? 'brand' : 'bad'} className="flex-1" />
                    <span className="w-9 text-right tabular-nums text-muted">{r.count}</span>
                  </li>
                ))}
                </ul>
                {data.counts.reduce((n, c) => n + c.count, 0) < data.total && <p className="mt-3 text-xs text-muted">From the latest 100 ratings of each dish.</p>}
              </div>
            </Card>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Tabs
                style="segmented"
                label="Filter reviews"
                value={filter}
                onChange={setFilter}
                tabs={[
                  { id: 'all', label: 'All', count: count('all') },
                  { id: 'high', label: '4 stars and up', count: count('high') },
                  { id: 'low', label: '3 stars and down', count: count('low') },
                ]}
              />
              <Select
                aria-label="Sort reviews"
                align="right"
                value={sort}
                onChange={setSort}
                className="h-9 w-auto! border-line-strong sm:text-[13px]"
                options={[
                  { value: 'recent', label: 'Most recent' },
                  { value: 'high', label: 'Highest rating' },
                  { value: 'low', label: 'Lowest rating' },
                ]}
              />
            </div>

            <div className="space-y-3">
              {list.map((r) => (
                <article key={r.id} className="rounded-xl border border-transparent bg-white p-5 shadow-card">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.name} size="lg" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{r.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                        {r.rating !== undefined && <Stars value={r.rating} size={13} />}
                        <span>{r.at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        <span className="rounded-md bg-hover px-2 py-0.5 text-xs text-gray-700">{r.meal}</span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 break-words text-sm leading-6 text-gray-800">{r.text}</p>
                </article>
              ))}
              {list.length === 0 && <EmptyState icon={<MessagesSquare size={18} />} title={filter === 'all' ? 'No written reviews yet' : 'No reviews match this filter'} />}
            </div>
          </>
        )}
      </PageBody>
    </>
  )
}
