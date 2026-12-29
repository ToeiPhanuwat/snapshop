import { EyeOff } from "lucide-react";
import { STATUS_LABEL } from "@/lib/format";
import type { AdminProduct } from "@/types/api";
import { pill, STATUS_LOOK, TONE } from "./productLook";

/** Whether shoppers see an item, apart from the status that is the reason why they do not. The caller lays them out. */
export function ItemStatus({ status, onUserSite }: Pick<AdminProduct, "status" | "onUserSite">) {
  return (
    <>
      {onUserSite ? null : (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium">
          <EyeOff className="size-3.5" aria-hidden="true" />
          ไม่ขึ้นเว็บ
        </span>
      )}
      <span className={`${pill} ${TONE[STATUS_LOOK[status].tone]}`}>{STATUS_LABEL[status]}</span>
    </>
  );
}
