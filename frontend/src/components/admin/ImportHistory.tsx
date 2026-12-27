import { formatDateTime } from "@/lib/format";
import { keywordName } from "@/lib/keywords";
import type { Category, ImportResult } from "@/types/api";
import { AdminTable, EmptyList, headingCell } from "./AdminTable";
import { mutedText, pill, TONE } from "./productLook";

const cell = "px-4 py-3 text-sm";
const HEADINGS = ["เวลา", "คำค้น", "ไฟล์", "แถว", "ใหม่", "ราคาเปลี่ยน", "ซ่อน", "กลุ่มใหม่"];

function Count({ value }: { value: number }) {
  return <td className={`${cell} text-right ${value === 0 ? mutedText : "font-medium"}`}>{value.toLocaleString("th-TH")}</td>;
}

/** @param categories where the names of the imports' keywords are looked up */
export function ImportHistory({ imports, categories }: { imports: ImportResult[]; categories: Category[] }) {
  if (imports.length === 0) {
    return <EmptyList text="ยังไม่เคยนำเข้า" />;
  }
  return (
    <AdminTable
      headings={HEADINGS.map((heading) => (
        <th key={heading} className={headingCell}>
          {heading}
        </th>
      ))}
    >
      <tbody>
        {imports.map((i) => (
          <tr
            key={i.batchId}
            className="border-b border-slate-800 last:border-0 hover:bg-slate-800/40 light:border-slate-100 light:hover:bg-orange-50/40"
          >
            <td className={`${cell} whitespace-nowrap`}>{formatDateTime(i.importedAt)}</td>
            <td className={cell}>
              <span className={`${pill} ${TONE.orange}`}>{keywordName(categories, i.categoryCode)}</span>
            </td>
            <td className={`${cell} min-w-52 break-all`}>{i.sourceFiles}</td>
            <Count value={i.rowCount} />
            <Count value={i.insertedCount} />
            <Count value={i.priceChangedCount} />
            <Count value={i.notInLatestCount} />
            <Count value={i.newTypeCount} />
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
}
