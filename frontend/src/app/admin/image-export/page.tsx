import { Suspense } from "react";
import { MissingImageExport } from "@/components/admin/MissingImageExport";
import { getMissingImages } from "@/lib/api/admin";

export default function ImageExportPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-sm text-slate-400 light:text-slate-500">กำลังโหลด…</p>}>
        <Export />
      </Suspense>
    </div>
  );
}

async function Export() {
  return <MissingImageExport brands={await getMissingImages()} />;
}
