import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { confirmRuleGroupAction, moveAction, saleAction, type ActionState } from "@/app/admin/actions";
import { deferred, ruleGroup, similarGroup } from "@/test/fixtures";
import type { RuleGroupItem, RuleGroupReview } from "@/types/api";
import { AdminNoticeProvider } from "./AdminNotice";
import { RuleGroupReviewCard } from "./RuleGroupReviewCard";

vi.mock("@/app/admin/actions", () => ({ confirmRuleGroupAction: vi.fn(), moveAction: vi.fn(), saleAction: vi.fn() }));

// jsdom has no modal dialogs
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

const confirm = vi.mocked(confirmRuleGroupAction);
const move = vi.mocked(moveAction);
const sale = vi.mocked(saleAction);

/** One name group: item 11 waits, item 15 is on the site. */
const single = (fields: Partial<RuleGroupReview> = {}) =>
  ruleGroup({ pendingCount: 1, nameGroups: [ruleGroup().nameGroups[0]], ...fields });
/** One name group that shoppers do not see yet. */
const unseen = () => {
  const [nameGroup] = ruleGroup().nameGroups;
  return single({ nameGroups: [{ ...nameGroup, items: [nameGroup.items[0]] }] });
};
const show = (group: RuleGroupReview) => render(<RuleGroupReviewCard group={group} />, { wrapper: AdminNoticeProvider });

const unseenWithMergedBefore = () => ({
  ...unseen(),
  alreadyMerged: [{ code: "PT000013", name: "Aqua Gel 80 g", visibleCount: 3, minPrice: 90, maxPrice: 105 }],
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const checkbox = (code: string) => screen.getByRole("checkbox", { name: `รวม ${code}` });
const nameGroup = (name: string) => within(screen.getByRole("group", { name }));
const outcome = () => screen.getByRole("list", { name: "บนเว็บหลังยืนยัน" });
const similar = () => within(screen.getByRole("region", { name: "กลุ่มชื่อคล้ายบนเว็บ" }));

/**
 * The card holds every other decision back until an action is done. A test must not leave one running: React keeps
 * every action pending until all of them have settled, in the tests after it too.
 */
const done = () => vi.waitFor(() => screen.getAllByRole("switch").forEach((s) => expect(s).toBeEnabled()));

beforeEach(() => {
  for (const action of [confirm, move, sale]) action.mockReset().mockResolvedValue({ ok: true, message: "เสร็จแล้ว" });
});

describe("what the card shows", () => {
  test("the rule group, its name groups and each item with what tells it apart", () => {
    const group = ruleGroup();
    group.nameGroups[0].items[0].imageUrl = "https://cf/feed-11";
    show(group);

    expect(screen.getByRole("heading", { name: "Calmmea B5 Aqua Gel" })).toBeInTheDocument();
    expect(screen.getByText("รอ REVIEW 2 รายการ")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "PT000011" })).toHaveAttribute("href", "/admin/products?typeCode=PT000011");

    const [waiting, onSite] = nameGroup("Aqua Gel 10 g").getAllByRole("listitem");
    for (const text of ["11", "Dr.PONG Aqua Gel 10 g", "Shop A", "฿100.00", "รอตรวจ"]) {
      expect(within(waiting).getByText(text)).toBeInTheDocument();
    }
    expect(within(waiting).getByRole("img")).toHaveAttribute("src", "https://cf/feed-11");
    const shop = within(waiting).getByRole("link", { name: "เปิดลิงก์ Shopee" });
    expect(shop).toHaveAttribute("href", "https://s.shopee.co.th/a11");
    expect(shop).toHaveAttribute("target", "_blank");
    expect(waiting).not.toHaveTextContent("ไม่ได้อยู่ในกลุ่มตามกฎนี้");
    expect(onSite).toHaveTextContent("ไม่ได้อยู่ในกลุ่มตามกฎนี้");
    expect(within(onSite).getByText("ยังไม่มีรูป")).toBeInTheDocument();
    expect(nameGroup("Aqua Gel x6").getByRole("listitem")).toHaveTextContent("ไม่ทราบราคา");

    expect(nameGroup("Aqua Gel 10 g").getByText("2 รายการ · ฿100.00 – ฿110.00")).toBeInTheDocument();
    expect(nameGroup("Aqua Gel x6").getByText("1 รายการ · ยังไม่มีราคา")).toBeInTheDocument();
    expect(screen.queryByText(/^รวมเข้า/)).not.toBeInTheDocument();
  });

  test("a rule group with nothing waiting says its name groups can be merged", () => {
    show(ruleGroup({ pendingCount: 0 }));
    expect(screen.getByText("ยุบรวมได้")).toBeInTheDocument();
    expect(screen.queryByText(/รอ REVIEW/)).not.toBeInTheDocument();
  });

  test("a name group of more than three items is folded behind up to four of its pictures", async () => {
    const group = single();
    const item = (itemId: number, fields: Partial<RuleGroupItem> = {}) => ({ ...group.nameGroups[0].items[1], itemId, ...fields });
    group.nameGroups[0].items = [
      item(1, { status: "REVIEW", inRule: true }),
      ...[2, 3, 4, 5, 6].map((id) => item(id, { imageUrl: `https://cf/${id}` })),
    ];
    show(group);
    const block = nameGroup("Aqua Gel 10 g");
    expect(block.queryByRole("listitem")).not.toBeInTheDocument();
    expect(block.getByText("รอตรวจ 1 รายการ")).toBeInTheDocument();
    expect(block.getAllByRole("img").map((img) => img.getAttribute("src"))).toEqual([2, 3, 4, 5].map((id) => `https://cf/${id}`));

    await userEvent.click(button("ดูรายการ"));
    expect(block.getAllByRole("listitem")).toHaveLength(6);
    expect(block.queryByText("รอตรวจ 1 รายการ")).not.toBeInTheDocument();
    await userEvent.click(button("ซ่อนรายการ"));
    expect(block.queryByRole("listitem")).not.toBeInTheDocument();
  });

  test("three items or fewer are never folded", () => {
    const group = single();
    group.nameGroups[0].items.push({ ...group.nameGroups[0].items[1], itemId: 16 });
    show(group);
    expect(nameGroup("Aqua Gel 10 g").getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /รายการ$/ })).not.toBeInTheDocument();
  });

  test("a folded name group without any picture says so once, and counts nothing that does not wait", () => {
    const group = single();
    group.nameGroups[0].items = [1, 2, 3, 4].map((itemId) => ({ ...group.nameGroups[0].items[1], itemId }));
    show(group);
    expect(screen.getAllByText("ยังไม่มีรูป")).toHaveLength(1);
    expect(screen.queryByText(/^รอตรวจ/)).not.toBeInTheDocument();
  });
});

describe("a rule group over several name groups", () => {
  test("ticks every one, and says what the site will show as the ticks change", async () => {
    show(ruleGroup());
    expect(checkbox("PT000011")).toBeChecked();
    expect(checkbox("PT000012")).toBeChecked();
    expect(outcome()).toHaveTextContent("Calmmea B5 Aqua Gel 2 รายการ ฿100.00 – ฿110.00");
    expect(outcome()).toHaveTextContent("1 รายการยังไม่มีราคา");

    await userEvent.click(checkbox("PT000012"));
    expect(button("รวม 1 กลุ่ม")).toBeInTheDocument();
    expect(outcome()).toHaveTextContent("Aqua Gel x6 ยังไม่ขึ้นเว็บ");
    await userEvent.click(checkbox("PT000012"));
    expect(checkbox("PT000012")).toBeChecked();
    expect(button("รวม 2 กลุ่ม")).toBeInTheDocument();
  });

  test("a name group already merged cannot be ticked, and says where it went", () => {
    const elsewhere = { code: "PT000009", name: "Aqua Gel all sizes", visibleCount: 8, minPrice: 90, maxPrice: 250 };
    const group = ruleGroup({ otherRuleGroups: [elsewhere] });
    group.nameGroups[0].mergedIntoCode = "PT000009";
    group.nameGroups[1].mergedIntoCode = "PT000003";
    show(group);

    expect(checkbox("PT000011")).toBeDisabled();
    expect(checkbox("PT000011")).not.toBeChecked();
    expect(screen.getByText("รวมเข้า PT000009 แล้ว")).toBeInTheDocument();
    expect(checkbox("PT000012")).toBeDisabled();
    expect(checkbox("PT000012")).toBeChecked();
    expect(screen.getAllByText(/^รวมเข้า/)).toHaveLength(2);
    expect(nameGroup("Aqua Gel x6").getByText("รวมเข้ากลุ่มนี้แล้ว")).toBeInTheDocument();
    expect(outcome()).toHaveTextContent("Aqua Gel all sizes 10 รายการ ฿90.00 – ฿250.00");
  });

  test("merging two or more asks again first, naming them, and can be called off", async () => {
    show(ruleGroup());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(button("รวม 2 กลุ่ม"));
    const dialog = screen.getByRole("dialog", { name: "รวม 2 กลุ่มเข้า Calmmea B5 Aqua Gel?" });
    expect(within(dialog).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Aqua Gel 10 g PT000011 · 2 รายการ",
      "Aqua Gel x6 PT000012 · 1 รายการ",
    ]);
    expect(dialog).toHaveTextContent("ยกเลิกไม่ได้");

    await userEvent.click(within(dialog).getByRole("button", { name: "กลับไปแก้" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();

    await userEvent.click(button("รวม 2 กลุ่ม"));
    await userEvent.click(button("รวมเลย"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect([...confirm.mock.calls[0][1]]).toEqual([
      ["code", "PT000003"],
      ["merge", "PT000011"],
      ["merge", "PT000012"],
    ]);
  });

  test("asks also when one joins groups merged before, and names those", async () => {
    show(unseenWithMergedBefore());
    expect(outcome()).toHaveTextContent("Calmmea B5 Aqua Gel 4 รายการ ฿90.00 – ฿105.00");
    await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
    expect(confirm).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "รวม 1 กลุ่มเข้า Calmmea B5 Aqua Gel?" });
    expect(within(dialog).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Aqua Gel 10 g PT000011 · 1 รายการ",
      "Aqua Gel 80 g PT000013 · รวมไว้แล้ว",
    ]);
    await userEvent.click(button("รวมเลย"));
    expect(confirm.mock.calls[0][1].getAll("merge")).toEqual(["PT000011"]);
  });

  test("merging one or none does not ask", async () => {
    show(ruleGroup());
    await userEvent.click(checkbox("PT000011"));
    await userEvent.click(button("รวม 1 กลุ่ม"));
    expect(confirm.mock.calls[0][1].getAll("merge")).toEqual(["PT000012"]);
    await done();
    await userEvent.click(checkbox("PT000012"));
    await userEvent.click(button("ยืนยัน ไม่รวมกลุ่ม"));
    expect(confirm.mock.calls[1][1].getAll("merge")).toEqual([]);
  });
});

describe("a rule group over one name group", () => {
  const byRule = () => screen.getByRole("radio", { name: /^Calmmea B5 Aqua Gel/ });
  const byName = () => screen.getByRole("radio", { name: /^Aqua Gel 10 g/ });

  test("asks which name the site shows instead of what to merge", async () => {
    show(unseen());
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(byRule()).toBeChecked();
    expect(byRule()).toHaveAccessibleName("Calmmea B5 Aqua Gel กลุ่มตามกฎ PT000003");
    expect(byName()).toHaveAccessibleName("Aqua Gel 10 g กลุ่มตามชื่อ PT000011");
    expect(outcome()).not.toHaveTextContent("ยังไม่มีราคา");
    await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
    expect(confirm.mock.calls[0][1].getAll("merge")).toEqual(["PT000011"]);
    await done();

    await userEvent.click(byName());
    expect(byName()).toBeChecked();
    expect(outcome()).toHaveTextContent("Aqua Gel 10 g 1 รายการ");
    await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
    expect(confirm.mock.calls[1][1].getAll("merge")).toEqual([]);

    await done();
    await userEvent.click(byRule());
    expect(byRule()).toBeChecked();
  });

  test("keeps the name shoppers know unless the admin chooses the other, also after a move", async () => {
    const { rerender } = show(unseen());
    await userEvent.click(byName());
    const moved = single();
    moved.nameGroups[0] = { ...moved.nameGroups[0], code: "PT000021", name: "Aqua Gel 30 g" };
    rerender(<RuleGroupReviewCard group={moved} />);

    expect(screen.getByRole("radio", { name: /^Aqua Gel 30 g/ })).toBeChecked();
    await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
    expect(confirm.mock.calls[0][1].getAll("merge")).toEqual([]);
    await done();

    await userEvent.click(byRule());
    expect(byRule()).toBeChecked();
    await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
    expect(confirm.mock.calls[1][1].getAll("merge")).toEqual(["PT000021"]);
    await done();
  });

  test("has no name to choose once it was merged", () => {
    const group = single();
    group.nameGroups[0].mergedIntoCode = "PT000003";
    show(group);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getByText("รวมเข้ากลุ่มนี้แล้ว")).toBeInTheDocument();
  });
});

describe("similar groups on the site", () => {
  test("show what the admin compares, and take the one item that waits", async () => {
    show(single({ similarGroups: [similarGroup({ imageUrl: "https://cf/21" }), similarGroup({ code: "PT000022", mergedIntoCode: "PT000009" })] }));
    const [first, second] = similar().getAllByRole("listitem");
    expect(first).toHaveTextContent("Aqua Gel 30 g");
    expect(first).toHaveTextContent("3 รายการ · ฿150.00 – ฿190.00");
    expect(within(first).getByRole("img", { name: "Aqua Gel 30 g" })).toHaveAttribute("src", "https://cf/21");
    expect(within(first).getByRole("link", { name: "PT000021" })).toHaveAttribute("href", "/admin/products?typeCode=PT000021");
    expect(first).not.toHaveTextContent("แสดงในกลุ่ม");
    expect(second).toHaveTextContent("แสดงในกลุ่ม PT000009");
    expect(similar().queryByRole("link", { name: /หน้าสินค้า/ })).not.toBeInTheDocument();

    await userEvent.click(within(second).getByRole("button", { name: "ย้ายสินค้าไปกลุ่มนี้" }));
    expect(Object.fromEntries(move.mock.calls[0][1])).toEqual({ itemId: "11", productTypeCode: "PT000022" });
    expect(await screen.findByText("สินค้า 11: เสร็จแล้ว")).toBeInTheDocument();
  });

  test("with several items waiting, the admin moves each on the item page", () => {
    show(ruleGroup({ similarGroups: [similarGroup()] }));
    expect(similar().queryByRole("button")).not.toBeInTheDocument();
    expect(similar().getByRole("link", { name: "เลือกสินค้าที่จะย้ายในหน้าสินค้า" })).toHaveAttribute(
      "href",
      "/admin/products?typeCode=PT000003&status=REVIEW",
    );
  });

  test("with nothing waiting they are only for comparing", () => {
    const group = ruleGroup({ pendingCount: 0, similarGroups: [similarGroup()] });
    group.nameGroups.flatMap((g) => g.items).forEach((item) => (item.status = "OK"));
    show(group);
    expect(similar().getByText("Aqua Gel 30 g")).toBeInTheDocument();
    expect(similar().queryByRole("button")).not.toBeInTheDocument();
    expect(similar().getAllByRole("link")).toHaveLength(1);
  });

  test("says when there is none", () => {
    show(single());
    expect(similar().getByText("ไม่พบกลุ่มชื่อคล้าย")).toBeInTheDocument();
  });
});

test("the switch takes an item off sale", async () => {
  show(single());
  await userEvent.click(screen.getAllByRole("switch", { name: "เปิดขาย" })[1]);
  expect(Object.fromEntries(sale.mock.calls[0][1])).toEqual({ itemId: "15", onSale: "false" });
  expect(await screen.findByText("สินค้า 15: เสร็จแล้ว")).toBeInTheDocument();
});

test("what came of confirming outlives the card", async () => {
  confirm.mockResolvedValue({ ok: false, message: "กลุ่ม PT000011 รวมเข้ากลุ่มตามกฎอื่นแล้ว" });
  const { rerender } = show(single());
  await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
  const message = "Calmmea B5 Aqua Gel: กลุ่ม PT000011 รวมเข้ากลุ่มตามกฎอื่นแล้ว";
  expect(await screen.findByText(message)).toBeInTheDocument();
  rerender(<p>ไม่มีกลุ่ม</p>);
  expect(screen.getByText(message)).toBeInTheDocument();
});

test("confirming again takes the previous outcome away first", async () => {
  show(single());
  await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
  await screen.findByText(/เสร็จแล้ว$/);
  await done();
  const answer = deferred<ActionState>();
  confirm.mockReturnValue(answer.promise);
  await userEvent.click(button("ยืนยันให้ขึ้นเว็บ"));
  expect(screen.queryByText(/เสร็จแล้ว$/)).not.toBeInTheDocument();
  answer.resolve(null);
  await done();
});

describe("one decision at a time", () => {
  const group = () => single({ similarGroups: [similarGroup()] });
  test.each([
    ["confirming", confirm, () => button("ยืนยันให้ขึ้นเว็บ"), "กำลังยืนยัน…"],
    ["moving", move, () => button("ย้ายสินค้าไปกลุ่มนี้"), "กำลังย้าย…"],
    ["the switch", sale, () => screen.getAllByRole("switch")[0], null],
  ] as const)("while %s runs, nothing else on the card can be decided", async (_, action, control, running) => {
    const answer = deferred<ActionState>();
    action.mockReturnValue(answer.promise);
    show(group());
    const decisions = () => [...screen.getAllByRole("switch"), ...screen.getAllByRole("radio"), ...screen.getAllByRole("button")];

    await userEvent.click(control());
    expect(decisions()).toHaveLength(6);
    for (const decision of decisions()) expect(decision).toBeDisabled();
    if (running) expect(button(running)).toBeInTheDocument();

    answer.resolve({ ok: true, message: "เสร็จแล้ว" });
    expect(await screen.findByText(/เสร็จแล้ว$/)).toBeInTheDocument();
    await vi.waitFor(() => decisions().forEach((decision) => expect(decision).toBeEnabled()));
  });

  test("the ticks wait too", async () => {
    const answer = deferred<ActionState>();
    confirm.mockReturnValue(answer.promise);
    show(ruleGroup());
    await userEvent.click(checkbox("PT000011"));
    await userEvent.click(button("รวม 1 กลุ่ม"));
    expect(checkbox("PT000011")).toBeDisabled();
    expect(checkbox("PT000012")).toBeDisabled();
    answer.resolve(null);
    await done();
  });
});
