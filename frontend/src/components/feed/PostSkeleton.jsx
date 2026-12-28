// Placeholder card while the feed loads.
export default function PostSkeleton() {
  return (
    <div className="rounded-xl border border-line/70 bg-surface p-4 shadow-lift" aria-hidden="true">
      <div className="flex animate-pulse items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-sunken" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-32 rounded bg-sunken" />
          <div className="h-2.5 w-48 rounded bg-sunken" />
        </div>
      </div>
      <div className="mt-4 animate-pulse space-y-2">
        <div className="h-3 w-full rounded bg-sunken" />
        <div className="h-3 w-11/12 rounded bg-sunken" />
        <div className="h-3 w-2/3 rounded bg-sunken" />
      </div>
      <div className="mt-5 flex animate-pulse gap-2 border-t border-line pt-3">
        <div className="h-8 flex-1 rounded-lg bg-sunken" />
        <div className="h-8 flex-1 rounded-lg bg-sunken" />
      </div>
    </div>
  )
}
