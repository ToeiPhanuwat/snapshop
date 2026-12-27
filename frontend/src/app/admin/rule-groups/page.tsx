import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyList } from "@/components/admin/AdminTable";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { RuleGroupFilterBar } from "@/components/admin/RuleGroupFilterBar";
import { RuleGroupReviewCard } from "@/components/admin/RuleGroupReviewCard";
import { RuleGroupStatusCards } from "@/components/admin/RuleGroupStatusCards";
import { PageSizeLinks, TablePagination } from "@/components/admin/TablePagination";
import { getRuleGroups } from "@/lib/api/admin";
import { hasRuleGroupSearch, listRuleGroups, parseRuleGroupFilters, ruleGroupsHref } from "@/lib/ruleGroupFilters";

export default function AdminRuleGroupsPage({ searchParams }: PageProps<"/admin/rule-groups">) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">REVIEW กลุ่มตามกฎ</h1>
          <p className="mt-1 text-sm text-slate-400 light:text-slate-500">
            สินค้าที่รอ REVIEW จะขึ้นเว็บเมื่อยืนยัน กลุ่มตามชื่อที่รวมจะแสดงบนเว็บเป็นกลุ่มเดียวด้วยชื่อกลุ่มตามกฎ
          </p>
        </div>
        <RefreshButton />
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400 light:text-slate-500">กำลังโหลด…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/admin/rule-groups">, "searchParams">) {
  const filters = parseRuleGroupFilters(await searchParams);
  const { groups, total, counts } = listRuleGroups(await getRuleGroups(), filters);
  if (groups.length === 0 && total > 0) {
    // The last page lost its last group (it was confirmed), or the address is old
    redirect(ruleGroupsHref({ ...filters, page: Math.ceil(total / filters.size) - 1 }));
  }
  return (
    <>
      <RuleGroupStatusCards counts={counts} filters={filters} />
      <RuleGroupFilterBar filters={filters} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400 light:text-slate-500">พบ {total.toLocaleString("th-TH")} กลุ่ม</p>
        <PageSizeLinks filters={filters} href={ruleGroupsHref} />
      </div>
      {groups.map((group) => (
        <RuleGroupReviewCard key={group.code} group={group} />
      ))}
      {total === 0 ? (
        <EmptyList text={hasRuleGroupSearch(filters) ? "ไม่พบกลุ่มที่ตรงกับเงื่อนไข" : "ไม่มีกลุ่มที่รอ REVIEW หรือยุบรวมได้"} />
      ) : null}
      <TablePagination filters={filters} href={ruleGroupsHref} total={total} unit="กลุ่ม" />
    </>
  );
}
