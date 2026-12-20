import { WRAP } from "@/lib/ui";
import Logo from "./Logo";

/** Static first paint shown while the browser-only dashboard loads. */
export default function DashboardSkeleton() {
  const block = "card animate-pulse";
  return (
    <>
      <header className="z-30 border-b border-hairline bg-surface md:sticky md:top-0">
        <div className={`${WRAP} flex items-center gap-3 pt-4 pb-3`}>
          <Logo />
          <div>
            <h1 className="text-base font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
            <p className="text-sm text-muted">Loading...</p>
          </div>
        </div>
        <div className={`${WRAP} h-[45px]`} />
      </header>
      <main className={`${WRAP} py-6 sm:py-8`} aria-busy="true">
        <p className="sr-only">Loading live data...</p>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className={`${block} h-[460px] lg:col-span-3`} />
          <div className={`${block} h-[280px]`} />
          <div className={`${block} h-[280px] lg:col-span-2`} />
        </div>
      </main>
    </>
  );
}
