import { departureStatuses, labelOf, type DepartureStatus } from '@/lib/options'

export function StatusBadge({ status, seatsLeft }: { status: DepartureStatus; seatsLeft?: number | null }) {
  const label =
    status === 'open' && typeof seatsLeft === 'number' && seatsLeft > 0 && seatsLeft <= 5
      ? `剩 ${seatsLeft} 位`
      : labelOf(departureStatuses, status)
  return <span className={`badge badge-${status}`}>{label}</span>
}
