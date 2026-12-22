import { act, fireEvent, render, screen } from "@testing-library/react";
import { startTransition } from "react";
import { expect, test, vi } from "vitest";
import { deferred } from "@/test/fixtures";
import { RefreshButton } from "./RefreshButton";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

test("reloads the page's data and cannot be pressed again until it is there", async () => {
  const data = deferred<void>();
  refresh.mockImplementation(() => startTransition(() => data.promise));
  render(<RefreshButton />);
  const button = screen.getByRole("button", { name: "รีเฟรชข้อมูล" });

  await act(async () => fireEvent.click(button));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(button).toBeDisabled();
  await act(async () => data.resolve());
  expect(button).toBeEnabled();
});
