import { Suspense, type ReactElement } from "react";
import { orNull } from "@/lib/orNull";
import { PartFailed } from "./PartFailed";
import { mutedText } from "./productLook";

type Part = {
  /** Names the part when it cannot be shown. */
  title: string;
  /** Reads the part's data and renders it. */
  children: () => Promise<ReactElement>;
};

/** A part of a page with data of its own: it loads by itself, and when that fails the rest of the page stays usable. */
export function PagePart(part: Part) {
  return (
    <Suspense fallback={<p className={`text-sm ${mutedText}`}>กำลังโหลด…</p>}>
      <PartContent {...part} />
    </Suspense>
  );
}

/** Not left to an error boundary: that would go on showing the failure after the page's data is reloaded. */
export async function PartContent({ title, children }: Part) {
  return (await orNull(children())) ?? <PartFailed title={title} />;
}
