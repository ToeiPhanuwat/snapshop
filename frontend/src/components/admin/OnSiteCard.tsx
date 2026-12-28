import { Globe } from "lucide-react";
import Link from "next/link";
import { STATUS_LABEL } from "@/lib/format";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import type { AdminProductStatus } from "@/types/api";
import { hoveredRow, mutedText, panel, partHeading, smallLink, STATUS_LOOK, TONE } from "./productLook";

/** Those that an admin can do something about come first. */
const OFF_SITE: AdminProductStatus[] = ["REVIEW", "PRICE_PENDING", "NOT_IN_LATEST", "OUT_OF_STOCK", "TEST", "DISCONTINUED"];

const n = (value: number) => value.toLocaleString("th-TH");

/** How many items shoppers see, and how many they do not see for which reason. */
export function OnSiteCard({ products, groupsOnSite }: { products: Record<AdminProductStatus, number>; groupsOnSite: number }) {
  const hidden = OFF_SITE.filter((status) => products[status] > 0);
  return (
    <section aria-labelledby="overview-on-site" className={`overflow-hidden ${panel}`}>
      <div className="p-4">
        <h2 id="overview-on-site" className={partHeading}>
          บนเว็บตอนนี้
        </h2>
        <p className="mt-2">
          <span className="text-3xl font-bold">{n(products.OK)}</span>{" "}
          <span className={`text-sm ${mutedText}`}>{`รายการ ใน ${n(groupsOnSite)} กลุ่ม`}</span>
        </p>
        <Link href="/" className={`mt-2 ${smallLink}`}>
          <Globe className="size-3.5" aria-hidden="true" />
          ดูเว็บ user
        </Link>
      </div>
      {hidden.length > 0 ? (
        <div className="border-t border-slate-800 py-3 light:border-slate-100">
          <h3 className={`px-4 pb-1 text-xs ${mutedText}`}>{`ไม่แสดงบนเว็บ ${n(hidden.reduce((sum, status) => sum + products[status], 0))} รายการ`}</h3>
          <ul>
            {hidden.map((status) => {
              const { icon: Icon, tone } = STATUS_LOOK[status];
              return (
                <li key={status}>
                  <Link
                    href={productsHref({ ...NO_PRODUCT_FILTERS, status })}
                    className={`flex items-center gap-2.5 px-4 py-1.5 text-sm ${hoveredRow}`}
                  >
                    <Icon className={`size-4 shrink-0 border-0 ${TONE[tone]} !bg-transparent`} aria-hidden="true" />
                    <span className="flex-1">{STATUS_LABEL[status]}</span>
                    <span className="font-semibold">{n(products[status])}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
