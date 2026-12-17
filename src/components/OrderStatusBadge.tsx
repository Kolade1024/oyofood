import { Badge } from './ui'
import type { Order } from '../data/mock'

/** One status language everywhere: new → brand, preparing → info, ready → ok, done → gray, cancelled → bad. */
export function OrderStatusBadge({ order: o }: { order: Order }) {
  switch (o.status) {
    case 'incoming':
      return (
        <Badge tone="brand">
          New · {o.minsAgo < 60 ? `${o.minsAgo}m` : o.minsAgo < 1440 ? `${Math.floor(o.minsAgo / 60)}h` : `${Math.floor(o.minsAgo / 1440)}d`} ago
        </Badge>
      )
    case 'prep':
      return <Badge tone="info">Preparing{o.prepLeft !== undefined && ` · ${o.prepLeft}m left`}</Badge>
    case 'ready':
      return <Badge tone="ok">Ready for pickup</Badge>
    case 'completed':
      return <Badge tone="gray">Completed</Badge>
    case 'cancelled':
      return <Badge tone="bad">Cancelled</Badge>
  }
}
