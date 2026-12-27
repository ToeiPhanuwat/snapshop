import {
  Boxes,
  ChevronDown,
  CircleCheck,
  Equal,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GitMerge,
  Plus,
  Rss,
  SkipForward,
  Tag,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/format";
import type { ImportPreview, ItemLine } from "@/types/api";
import { IconTile } from "./IconTile";
import { codeChip, mutedText, panel, pill, TONE } from "./productLook";

type Look = { icon: LucideIcon; tone: keyof typeof TONE };

const line = "border-t border-slate-800 py-2 text-sm first:border-0 light:border-slate-100";

function CountTile({ label, value, icon, tone }: Look & { label: string; value: number }) {
  return (
    <div className={`relative flex min-h-15 flex-col justify-center py-3 pl-14.5 pr-3 ${panel}`}>
      <dt className={`text-[11px] leading-tight ${mutedText}`}>
        <IconTile icon={icon} tone={value === 0 ? "slate" : tone} className="absolute left-3 top-1/2 size-9 -translate-y-1/2" />
        {label}
      </dt>
      <dd className="text-lg font-bold leading-tight">{value.toLocaleString("th-TH")}</dd>
    </div>
  );
}

function Section({ title, icon, tone, children }: Look & { title: string; children: ReactNode[] }) {
  const count = children.length;
  return (
    <details className={`group ${panel}`} open={count > 0 && count <= 20}>
      <summary className={`flex cursor-pointer list-none items-center gap-3 p-3 sm:px-4 ${count === 0 ? mutedText : ""}`}>
        <IconTile icon={icon} tone={count === 0 ? "slate" : tone} className="size-8" />
        <span className="flex-1 text-sm font-medium">{`${title} (${count.toLocaleString("th-TH")})`}</span>
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-slate-800 px-4 py-2 light:border-slate-200">
        {count === 0 ? <p className={`py-1 text-sm ${mutedText}`}>ไม่มี</p> : <ul>{children}</ul>}
      </div>
    </details>
  );
}

/** The spaces keep the parts apart where the line is read as plain text. */
function Item({ item, children }: { item: ItemLine; children?: ReactNode }) {
  return (
    <li className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 ${line}`}>
      <span className={`font-[family-name:var(--font-jetbrains),monospace] ${codeChip} hover:no-underline`}>{item.itemId}</span>{" "}
      <span className="min-w-0 flex-1 basis-52">{item.name}</span> {children}
    </li>
  );
}

const nameLine = (name: string) => (
  <li key={name} className={line}>
    {name}
  </li>
);

/** What importing the file would change; nothing has been written yet. */
export function ImportPreviewView({ preview, keywordName }: { preview: ImportPreview; keywordName: string }) {
  return (
    <>
      <div>
        <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
          พรีวิว <span className={`${pill} ${TONE.orange}`}>{keywordName}</span>
        </h2>
        <p className={`mt-1 text-sm ${mutedText}`}>ยังไม่มีอะไรถูกบันทึก ตัวเลขคำนวณด้วยกฎเดียวกับการนำเข้าจริง</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <CountTile label="แถวในไฟล์" value={preview.rowCount} icon={FileSpreadsheet} tone="slate" />
        <CountTile label="รายการใหม่" value={preview.insertedCount} icon={Plus} tone="emerald" />
        <CountTile label="ราคาเปลี่ยน" value={preview.priceChangedCount} icon={Tag} tone="orange" />
        <CountTile label="ราคาเท่าเดิม" value={preview.unchangedCount} icon={Equal} tone="slate" />
        <CountTile label="ข้าม" value={preview.skipped.length} icon={SkipForward} tone="slate" />
        <CountTile label="จะถูกซ่อน" value={preview.notInLatestCount} icon={EyeOff} tone="rose" />
        <CountTile label="กลุ่มใหม่" value={preview.newTypeCount} icon={Boxes} tone="sky" />
        <CountTile label="รอเช็คกับ feed" value={preview.feedItemCount} icon={Rss} tone="violet" />
        <CountTile label="รอ REVIEW กลุ่มตามกฎ" value={preview.ruleReviewCount} icon={Eye} tone="amber" />
        <CountTile label="กลุ่มตามกฎผ่านอัตโนมัติ" value={preview.autoPassedCount} icon={CircleCheck} tone="emerald" />
      </dl>
      <Section title="ราคาเปลี่ยน" icon={Tag} tone="orange">
        {preview.priceChanges.map((change) => (
          <Item key={change.itemId} item={change}>
            <span className="whitespace-nowrap">
              <s className={mutedText}>{formatPrice(change.oldPrice)}</s> → <strong>{formatPrice(change.newPrice)}</strong>
            </span>
          </Item>
        ))}
      </Section>
      <Section title="จะถูกซ่อน (ไม่อยู่ในไฟล์นี้)" icon={EyeOff} tone="rose">
        {preview.toHide.map((item) => (
          <Item key={item.itemId} item={item} />
        ))}
      </Section>
      <Section title="ข้าม (อยู่กับคำค้นอื่นแล้ว)" icon={SkipForward} tone="slate">
        {preview.skipped.map((item) => (
          <Item key={item.itemId} item={item}>
            <span className={`text-xs ${mutedText}`}>อยู่กับ {item.keywordName}</span>
          </Item>
        ))}
      </Section>
      <Section title="จะรอตรวจ (REVIEW)" icon={Eye} tone="amber">
        {preview.toReview.map((item) => (
          <Item key={item.itemId} item={item} />
        ))}
      </Section>
      <Section title="กลุ่มใหม่" icon={Boxes} tone="sky">
        {preview.newTypes.map(nameLine)}
      </Section>
      <Section title="กลุ่มตามกฎใหม่" icon={GitMerge} tone="violet">
        {preview.newRuleTypes.map(nameLine)}
      </Section>
    </>
  );
}
