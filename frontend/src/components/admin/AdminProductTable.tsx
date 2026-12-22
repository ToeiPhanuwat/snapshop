import { SearchX } from "lucide-react";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { AdminProduct } from "@/types/api";
import { AdminProductRow } from "./AdminProductRow";
import { mutedText, panel } from "./productLook";

const HEADINGS = ["สินค้า", "ร้านค้า", "ราคา", "สถานะ", "เปิดขาย", "เห็นล่าสุด", "จัดการ"];

/** Items with the admin's decisions about each. On a narrow screen the table scrolls sideways in its own frame. */
export function AdminProductTable({ products, empty = "ไม่มีรายการ" }: { products: AdminProduct[]; empty?: string }) {
  if (products.length === 0) {
    return (
      <div className={`p-10 text-center ${panel}`}>
        <SearchX className={`mx-auto mb-2 size-7 ${mutedText}`} aria-hidden="true" />
        <p className={`text-sm ${mutedText}`}>{empty}</p>
      </div>
    );
  }
  return (
    <div className={`overflow-hidden ${panel}`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr
              className={`border-b border-slate-800 bg-slate-800/50 text-[11px] light:border-slate-200 light:bg-slate-50 ${mutedText}`}
            >
              {HEADINGS.map((heading) => (
                <th key={heading} className={`whitespace-nowrap px-4 py-3 font-semibold ${heading === "ราคา" ? "text-right" : ""}`}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          {/* Dates and prices are written here, on the server: a browser may write Thai dates differently. */}
          {products.map((p) => (
            <AdminProductRow key={p.productId} product={p} price={formatPrice(p.price)} lastSeen={formatDateTime(p.lastSeenAt)} />
          ))}
        </table>
      </div>
    </div>
  );
}
