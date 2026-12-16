import { Brand } from "@/components/ui/Brand";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BackLink } from "./BackLink";

const legend = "flex items-center gap-1.5 rounded-full border px-2.5 py-1";

/** @param comparable whether there are two or more offers, so that the labels can appear */
export function OfferHeader({ code, comparable }: { code: string; comparable: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md light:border-slate-200 light:bg-white/90">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <BackLink code={code} />
          <div className="min-w-0 flex-1">
            <Brand />
          </div>
          <ThemeToggle />
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-sm font-bold sm:text-base">เปรียบเทียบข้อเสนอ (เรียงราคาน้อยไปมาก)</p>
          {comparable ? (
            <div className="hidden items-center gap-3 text-xs sm:flex">
              <span className={`${legend} border-emerald-500/30 bg-emerald-500/10 text-emerald-400 light:text-emerald-700`}>
                <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
                ราคาถูกที่สุด
              </span>
              <span className={`${legend} border-amber-400/30 bg-amber-400/10 text-amber-400 light:text-amber-700`}>
                <span className="size-2 rounded-full bg-amber-400" aria-hidden="true" />
                ขายดีที่สุด
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
