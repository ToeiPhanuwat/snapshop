import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { addKeywordAction, type ActionState } from "@/app/admin/actions";
import { CATEGORIES, deferred } from "@/test/fixtures";
import { KeywordForm } from "./KeywordForm";

vi.mock("@/app/admin/actions", () => ({ addKeywordAction: vi.fn() }));

const add = vi.mocked(addKeywordAction);
const onAdded = vi.fn();
const code = () => screen.getByLabelText<HTMLInputElement>(/^รหัส/);
const name = () => screen.getByLabelText<HTMLInputElement>(/^ชื่อที่แสดง/);
const button = () => screen.getByRole("button");

beforeEach(() => {
  add.mockReset();
  onAdded.mockReset();
});

/** The page around the form, which knows whether a keyword is being added. */
function Page({ disabled = false }: { disabled?: boolean }) {
  const [adding, setAdding] = useState(false);
  return (
    <KeywordForm categories={CATEGORIES} adding={adding} disabled={disabled || adding} onAdding={setAdding} onAdded={onAdded} />
  );
}

async function fillIn() {
  render(<Page />);
  await userEvent.type(code(), "iphone_case");
  await userEvent.type(name(), "เคส iPhone");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "หมวดใหญ่" }), "แก็ดเจ็ตและไอที");
}

describe("KeywordForm", () => {
  test("offers every category, also one without keywords, and needs both texts", async () => {
    render(<Page />);
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(CATEGORIES.map((c) => c.name));
    expect(button()).toBeDisabled();
    await userEvent.type(code(), "A");
    expect(button()).toBeDisabled();
    await userEvent.type(name(), "  ");
    expect(button()).toBeDisabled();
    await userEvent.type(name(), "B");
    expect(button()).toBeEnabled();
  });

  test("keeps the code to what the backend accepts", async () => {
    render(<Page />);
    await userEvent.type(code(), "dr. pong-ไทย_2");
    expect(code()).toHaveValue("DRPONG_2");
    expect(code()).toHaveAttribute("maxlength", "32");
  });

  test("files the keyword under the category that is shown when none was chosen", async () => {
    add.mockReturnValue(deferred<ActionState>().promise);
    render(<Page />);
    await userEvent.type(code(), "A");
    await userEvent.type(name(), "B");
    await userEvent.click(button());
    expect(Object.fromEntries(add.mock.calls[0][1])).toEqual({ code: "A", name: "B", categoryCode: "BEAUTY" });
  });

  test("adds the keyword, locked meanwhile, and hands over its code and the answer", async () => {
    const answer = deferred<ActionState>();
    add.mockReturnValue(answer.promise);
    await fillIn();
    await userEvent.click(button());

    expect(button()).toBeDisabled();
    expect(button()).toHaveTextContent("กำลังเพิ่ม…");
    expect(Object.fromEntries(add.mock.calls[0][1])).toEqual({
      code: "IPHONE_CASE",
      name: "เคส iPhone",
      categoryCode: "GADGET",
    });
    expect(onAdded).not.toHaveBeenCalled();

    answer.resolve({ ok: true, message: "เพิ่ม เคส iPhone แล้ว" });
    await waitFor(() => expect(onAdded).toHaveBeenCalledExactlyOnceWith("IPHONE_CASE", "เพิ่ม เคส iPhone แล้ว"));
  });

  test("is locked from outside while a file is on its way", async () => {
    const { rerender } = render(<Page />);
    await userEvent.type(code(), "A");
    await userEvent.type(name(), "B");
    expect(button()).toBeEnabled();
    rerender(<Page disabled />);
    for (const field of [code(), name(), screen.getByRole("combobox"), button()]) {
      expect(field).toBeDisabled();
    }
    expect(button()).toHaveTextContent(/^เพิ่มคำค้น$/);
  });

  test("a refusal says why and keeps what was typed", async () => {
    add.mockResolvedValue({ ok: false, message: "มีคำค้นรหัส IPHONE_CASE แล้ว" });
    await fillIn();
    await userEvent.click(button());
    expect(await screen.findByText("มีคำค้นรหัส IPHONE_CASE แล้ว")).toBeInTheDocument();
    expect(code()).toHaveValue("IPHONE_CASE");
    expect(onAdded).not.toHaveBeenCalled();
    expect(button()).toBeEnabled();

    add.mockReturnValue(deferred<ActionState>().promise);
    await userEvent.click(button());
    expect(screen.queryByText("มีคำค้นรหัส IPHONE_CASE แล้ว")).not.toBeInTheDocument();
  });

  test("an answer that never comes is reported and the form works again", async () => {
    add.mockRejectedValue(new TypeError("Failed to fetch"));
    await fillIn();
    await userEvent.click(button());
    expect(await screen.findByText(/เพิ่มไม่ได้/)).toBeInTheDocument();
    expect(button()).toBeEnabled();
  });
});
