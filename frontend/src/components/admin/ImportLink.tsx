import { FileUp } from "lucide-react";
import Link from "next/link";
import { primaryButton } from "./productLook";

/** The way to a new import, where that is the next thing to do. */
export function ImportLink() {
  return (
    <Link href="/admin/import" className={`inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm ${primaryButton}`}>
      <FileUp className="size-4" aria-hidden="true" />
      นำเข้าไฟล์
    </Link>
  );
}
