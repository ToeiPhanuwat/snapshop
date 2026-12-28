import { useEffect, useEffectEvent, useState } from "react";

const carriesFiles = (drag: DataTransfer | null): drag is DataTransfer => !!drag?.types.includes("Files");

/**
 * Takes files and folders dropped anywhere on the page. The browser is always kept from opening a dropped file itself, which
 * would leave the page and lose what is on it.
 *
 * @param busy refuse files for now
 * @param onDrop gets the drag during the drop itself; the browser empties it right afterwards
 * @returns how many files or folders are being dragged over the page; which ones is not known before the drop
 */
export function useFileDrop({ busy, onDrop }: { busy: boolean; onDrop: (drag: DataTransfer) => void }): number {
  const [dragged, setDragged] = useState(0);

  const over = useEffectEvent((event: DragEvent, drag: DataTransfer) => {
    event.preventDefault();
    drag.dropEffect = busy ? "none" : "copy";
    // Safari lists nothing before the drop
    setDragged([...drag.items].filter((item) => item.kind === "file").length || 1);
  });
  const drop = useEffectEvent((event: DragEvent, drag: DataTransfer) => {
    event.preventDefault();
    setDragged(0);
    if (!busy) {
      onDrop(drag);
    }
  });

  useEffect(() => {
    const page = new AbortController();
    const { signal } = page;
    // A picture dragged from the page itself carries a file too
    let fromThisPage = false;
    window.addEventListener("dragstart", () => (fromThisPage = true), { signal });
    // dragend is lost with an element that leaves the page during its drag; the pointer is silent until a drag is over
    for (const ending of ["dragend", "pointermove", "pointerdown"]) {
      window.addEventListener(ending, () => (fromThisPage = false), { signal });
    }
    window.addEventListener(
      "dragover",
      (event) => {
        if (!fromThisPage && carriesFiles(event.dataTransfer)) over(event, event.dataTransfer);
      },
      { signal },
    );
    window.addEventListener(
      "drop",
      (event) => {
        if (!fromThisPage && carriesFiles(event.dataTransfer)) drop(event, event.dataTransfer);
      },
      { signal },
    );
    window.addEventListener(
      "dragleave",
      (event) => {
        // Without a related target the drag has left the window, not just an element
        if (!event.relatedTarget) setDragged(0);
      },
      { signal },
    );
    return () => page.abort();
  }, []);

  return dragged;
}
