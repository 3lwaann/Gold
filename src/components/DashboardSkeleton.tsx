import { WRAP } from "@/lib/ui";
import Logo from "./Logo";

/** Static first paint shown while the browser-only dashboard loads. */
export default function DashboardSkeleton() {
  const block = "card animate-pulse";
  return (
    <>
      <header className="z-30 border-b border-hairline bg-white/85 backdrop-blur-md md:sticky md:top-0">
        <div className={`${WRAP} flex items-center gap-3 py-3`}>
          <Logo />
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
            <p className="text-xs text-muted">Loading...</p>
          </div>
        </div>
      </header>
      <main className={`${WRAP} space-y-5 py-5 sm:py-6`} aria-busy="true">
        <p className="sr-only">Loading live data...</p>
        <div className="grid gap-5 xl:grid-cols-12">
          <div className={`${block} h-[440px] xl:col-span-4`} />
          <div className={`${block} h-[440px] xl:col-span-8`} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${block} h-36`} />
          ))}
        </div>
      </main>
    </>
  );
}
