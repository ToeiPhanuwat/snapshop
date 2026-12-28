import { Clock, FileUp } from "lucide-react";
import Link from "next/link";
import { formatDateTime } from "@/lib/format";
import { FRESH_DAYS, importAge, type KeywordImport } from "@/lib/overview";
import { dividedRows, mutedText, panel, partHeading, smallLink } from "./productLook";

const n = (value: number) => value.toLocaleString("th-TH");

/** How old the data of each search keyword is. */
export function LatestImportsCard({ imports, now }: { imports: KeywordImport[]; now: string }) {
  return (
    <section aria-labelledby="overview-imports" className={`overflow-hidden ${panel}`}>
      <h2 id="overview-imports" className={`px-4 pt-4 ${partHeading}`}>
        นำเข้าล่าสุดของแต่ละคำค้น
      </h2>
      <ul className={`mt-1 ${dividedRows}`}>
        {imports.map(({ code, name, last }) => (
          <li key={code} className="px-4 py-2.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{name}</span>{" "}
              {last ? <Age importedAt={last.importedAt} now={now} /> : <span className={`text-xs ${mutedText}`}>ยังไม่เคยนำเข้า</span>}
            </div>
            {last ? (
              <p className={`text-xs ${mutedText}`}>
                ใหม่ {n(last.insertedCount)} · ราคาเปลี่ยน {n(last.priceChangedCount)} · หายไป {n(last.notInLatestCount)}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="border-t border-slate-800 px-4 py-3 light:border-slate-100">
        <Link href="/admin/import" className={smallLink}>
          <FileUp className="size-3.5" aria-hidden="true" />
          นำเข้าไฟล์ใหม่ และดูประวัติ
        </Link>
      </div>
    </section>
  );
}

function Age({ importedAt, now }: { importedAt: string; now: string }) {
  const { text, old } = importAge(importedAt, now);
  return (
    <span
      title={formatDateTime(importedAt)}
      className={`inline-flex shrink-0 items-center gap-1 text-xs ${old ? "font-medium text-amber-400 light:text-amber-700" : mutedText}`}
    >
      {old ? (
        <>
          <Clock className="size-3.5" aria-hidden="true" />
          <span className="sr-only">{`เกิน ${FRESH_DAYS} วัน`}</span>
        </>
      ) : null}
      {text}
    </span>
  );
}
