export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-lg bg-border/60" />
          <div className="h-4 w-72 rounded-md bg-border/40" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-lg bg-border/50" />
          <div className="h-9 w-32 rounded-lg bg-border/60" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-[132px] rounded-2xl border border-border bg-surface p-5"
          >
            <div className="flex justify-between">
              <div className="h-3 w-24 rounded bg-border/60" />
              <div className="h-8 w-8 rounded-xl bg-border/50" />
            </div>
            <div className="mt-4 h-7 w-32 rounded bg-border/60" />
            <div className="mt-3 h-3 w-28 rounded bg-border/40" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="h-[320px] rounded-2xl border border-border bg-surface xl:col-span-2" />
        <div className="h-[320px] rounded-2xl border border-border bg-surface" />
      </div>
    </div>
  );
}
