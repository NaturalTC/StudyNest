import { useSyncExternalStore } from 'react'
import { relativeTime, fullTimestamp, subscribeMinute, getMinuteTick } from '../../lib/feedTime'

// "5m" / "2h" / "Yesterday" with the full timestamp on hover; refreshes every minute.
export default function RelativeTime({ value, className = '' }) {
  const tick = useSyncExternalStore(subscribeMinute, getMinuteTick)
  return (
    <time dateTime={value} title={fullTimestamp(value)} className={className}>
      {relativeTime(value, new Date(tick))}
    </time>
  )
}
