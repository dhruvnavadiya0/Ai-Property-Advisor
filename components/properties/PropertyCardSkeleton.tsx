export function PropertyCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm animate-pulse">
      <div className="h-44 w-full bg-stone-200" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-2/3 rounded bg-stone-200" />
        <div className="h-3 w-1/2 rounded bg-stone-100" />
        <div className="flex gap-2">
          <div className="h-3 w-20 rounded bg-stone-100" />
          <div className="h-3 w-24 rounded bg-stone-100" />
        </div>
        <div className="flex gap-1.5 pt-1">
          <div className="h-5 w-14 rounded bg-stone-100" />
          <div className="h-5 w-12 rounded bg-stone-100" />
          <div className="h-5 w-16 rounded bg-stone-100" />
        </div>
        <div className="flex gap-2 pt-2">
          <div className="h-8 flex-1 rounded-lg bg-stone-100" />
          <div className="h-8 flex-1 rounded-lg bg-stone-200" />
        </div>
      </div>
    </div>
  );
}
