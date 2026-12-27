import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { dragOf } from "@/test/fixtures";
import { useFileDrop } from "./useFileDrop";

const onDrop = vi.fn();
const csv = new File(["x"], "a.csv");
const png = new File(["x"], "b.png");

function Page({ busy = false }: { busy?: boolean }) {
  const count = useFileDrop({ busy, onDrop });
  return (
    <div>
      <p data-testid="count">{count}</p>
      <div role="img" aria-label="picture on the page" />
    </div>
  );
}

const count = () => screen.getByTestId("count");
const picture = () => screen.getByRole("img");

afterEach(() => onDrop.mockReset());

describe("useFileDrop", () => {
  test("counts the files dragged over any part of the page and hands the drag over when dropped", () => {
    render(<Page />);
    expect(count()).toHaveTextContent("0");

    const drag = dragOf(csv, png);
    // fireEvent answers false when the page took the event from the browser
    expect(fireEvent.dragOver(document.body, { dataTransfer: drag })).toBe(false);
    expect(drag.dropEffect).toBe("copy");
    expect(count()).toHaveTextContent("2");

    expect(fireEvent.drop(picture(), { dataTransfer: drag })).toBe(false);
    expect(onDrop).toHaveBeenCalledExactlyOnceWith(drag);
    expect(count()).toHaveTextContent("0");
  });

  test("counts one file where the browser does not list them until the drop", () => {
    render(<Page />);
    fireEvent.dragOver(document.body, { dataTransfer: { ...dragOf(csv), items: [] } });
    expect(count()).toHaveTextContent("1");
  });

  test("does not count the texts that come along with a picture from another site", () => {
    render(<Page />);
    fireEvent.dragOver(document.body, { dataTransfer: { ...dragOf(png), items: [{ kind: "string" }, { kind: "file" }] } });
    expect(count()).toHaveTextContent("1");
  });

  test("while busy it refuses the files, and still keeps the browser from opening them", () => {
    render(<Page busy />);
    const drag = dragOf(csv);
    expect(fireEvent.dragOver(document.body, { dataTransfer: drag })).toBe(false);
    expect(drag.dropEffect).toBe("none");
    expect(count()).toHaveTextContent("1");

    expect(fireEvent.drop(document.body, { dataTransfer: drag })).toBe(false);
    expect(onDrop).not.toHaveBeenCalled();
    expect(count()).toHaveTextContent("0");
  });

  test("the drag is over once it leaves the window, not when it passes from one element to the next", () => {
    render(<Page />);
    fireEvent.dragOver(document.body, { dataTransfer: dragOf(csv) });

    const inside = createEvent.dragLeave(document.body);
    Object.defineProperty(inside, "relatedTarget", { value: picture() });
    fireEvent(document.body, inside);
    expect(count()).toHaveTextContent("1");

    fireEvent.dragLeave(document.body);
    expect(count()).toHaveTextContent("0");
  });

  test("leaves a dragged text to the browser", () => {
    render(<Page />);
    const text = { types: ["text/plain"], items: [{ kind: "string" }], files: [] };
    expect(fireEvent.dragOver(document.body, { dataTransfer: text })).toBe(true);
    expect(fireEvent.drop(document.body, { dataTransfer: text })).toBe(true);
    expect(count()).toHaveTextContent("0");
    expect(onDrop).not.toHaveBeenCalled();
  });

  test("a picture dragged from the page itself is not a new file, the next one from outside is", () => {
    render(<Page />);
    fireEvent.dragStart(picture());
    fireEvent.dragOver(document.body, { dataTransfer: dragOf(png) });
    expect(count()).toHaveTextContent("0");
    fireEvent.drop(document.body, { dataTransfer: dragOf(png) });
    expect(onDrop).not.toHaveBeenCalled();
    fireEvent.dragEnd(picture());

    fireEvent.drop(document.body, { dataTransfer: dragOf(png) });
    expect(onDrop).toHaveBeenCalledOnce();
  });

  // A picture taken off the page during its own drag never tells the window that the drag has ended
  test.each(["pointerMove", "pointerDown"] as const)("a %s shows that a drag of the page's own is over", (pointer) => {
    render(<Page />);
    fireEvent.dragStart(picture());
    fireEvent[pointer](document.body);
    const drag = dragOf(csv);
    expect(fireEvent.drop(document.body, { dataTransfer: drag })).toBe(false);
    expect(onDrop).toHaveBeenCalledExactlyOnceWith(drag);
  });

  test("stops listening when the page is left", () => {
    render(<Page />).unmount();
    act(() => {
      expect(fireEvent.dragOver(document.body, { dataTransfer: dragOf(csv) })).toBe(true);
      expect(fireEvent.drop(document.body, { dataTransfer: dragOf(csv) })).toBe(true);
    });
    expect(onDrop).not.toHaveBeenCalled();
  });
});
