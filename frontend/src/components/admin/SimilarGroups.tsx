import { FolderInput } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { useFormStatus } from "react-dom";
import { formatPriceRange } from "@/lib/format";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import { waits } from "@/lib/ruleGroupOutcome";
import type { RuleGroupReview } from "@/types/api";
import type { AnnouncedForm } from "./AdminNotice";
import { ItemThumbnail } from "./ItemThumbnail";
import { mutedText, outlineButton, pill, TONE } from "./productLook";
import { GroupCode } from "./RuleGroupItems";

/**
 * Groups the site already shows that may be of the same product. The one item that waits can be moved into one of
 * them from here; it still waits there. With several waiting, the admin picks which on the item page.
 */
export function SimilarGroups({ group, busy, moveForm }: { group: RuleGroupReview; busy: boolean; moveForm: AnnouncedForm }) {
  const headingId = useId();
  const { similarGroups } = group;
  const waiting = group.nameGroups.flatMap((g) => g.items).filter(waits);
  const movable = waiting.length === 1 ? waiting[0].itemId : null;
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className={`text-xs font-semibold ${mutedText}`}>
        กลุ่มชื่อคล้ายบนเว็บ
      </h3>
      {similarGroups.length === 0 ? (
        <p className={`mt-1 text-xs ${mutedText}`}>ไม่พบกลุ่มชื่อคล้าย</p>
      ) : (
        <>
          <p className={`mb-2 mt-0.5 text-xs ${mutedText}`}>อาจเป็นสินค้าเดียวกัน เทียบรูป ขนาด และราคาก่อนตัดสินใจ</p>
          <ul className="space-y-2">
            {similarGroups.map((similar) => (
              <li
                key={similar.code}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-dashed border-slate-700 px-3 py-2.5 light:border-slate-300"
              >
                <ItemThumbnail src={similar.imageUrl} alt={similar.name} themed />
                <div className="min-w-40 flex-1">
                  <p className="text-sm leading-snug">{similar.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <GroupCode code={similar.code} />
                    <span className={`text-xs ${mutedText}`}>
                      {similar.visibleCount.toLocaleString("th-TH")} รายการ · {formatPriceRange(similar.minPrice, similar.maxPrice)}
                    </span>
                    {similar.mergedIntoCode ? (
                      <span className={`${pill} ${TONE.slate}`}>แสดงในกลุ่ม {similar.mergedIntoCode}</span>
                    ) : null}
                  </div>
                </div>
                {movable ? (
                  <form {...moveForm}>
                    <input type="hidden" name="itemId" value={movable} />
                    <input type="hidden" name="productTypeCode" value={similar.code} />
                    <MoveButton disabled={busy} />
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          {waiting.length > 1 ? (
            <Link
              href={productsHref({ ...NO_PRODUCT_FILTERS, typeCode: group.code, status: "REVIEW" })}
              prefetch={false}
              className="mt-2 inline-block text-xs text-orange-400 hover:underline light:text-orange-700"
            >
              เลือกสินค้าที่จะย้ายในหน้าสินค้า
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

function MoveButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={disabled} className={`flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs ${outlineButton}`}>
      <FolderInput className="size-4" aria-hidden="true" />
      {pending ? "กำลังย้าย…" : "ย้ายสินค้าไปกลุ่มนี้"}
    </button>
  );
}
