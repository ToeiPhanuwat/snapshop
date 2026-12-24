import { formatDateTime, formatPrice } from "@/lib/format";
import type { AdminProduct } from "@/types/api";
import { AdminProductRow } from "./AdminProductRow";
import { AdminTable, EmptyList, headingCell } from "./AdminTable";

const HEADINGS = ["สินค้า", "ร้านค้า", "ราคา", "สถานะ", "เปิดขาย", "เห็นล่าสุด", "จัดการ"];

/** Items with the admin's decisions about each. */
export function AdminProductTable({ products, empty = "ไม่มีรายการ" }: { products: AdminProduct[]; empty?: string }) {
  if (products.length === 0) {
    return <EmptyList text={empty} />;
  }
  return (
    <AdminTable
      headings={HEADINGS.map((heading) => (
        <th key={heading} className={headingCell}>
          {heading}
        </th>
      ))}
    >
      {/* Dates and prices are written here, on the server: a browser may write Thai dates differently. */}
      {products.map((p) => (
        <AdminProductRow key={p.productId} product={p} price={formatPrice(p.price)} lastSeen={formatDateTime(p.lastSeenAt)} />
      ))}
    </AdminTable>
  );
}
