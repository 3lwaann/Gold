/** Static first paint shown while the browser-only dashboard loads. */
export default function DashboardSkeleton() {
  const block = "card animate-pulse";
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-hairline bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-[#f59e0b] to-[#b45309] text-xs font-bold text-white">
            Au
          </span>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
            <p className="hidden text-xs text-muted sm:block">Prices, macro drivers and news for gold, in one place</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8" aria-busy="true">
        <p className="sr-only">Loading live data...</p>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className={`${block} h-[420px] lg:col-span-7`} />
          <div className="grid gap-6 lg:col-span-5">
            <div className={`${block} h-[200px]`} />
            <div className={`${block} h-[196px]`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${block} h-44`} />
          ))}
        </div>
      </main>
    </>
  );
}
