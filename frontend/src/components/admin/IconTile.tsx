import type { LucideIcon } from "lucide-react";
import { TONE } from "./productLook";

/** An icon on a square of its colour. */
export function IconTile({ icon: Icon, tone, className = "size-9" }: { icon: LucideIcon; tone: keyof typeof TONE; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl border ${TONE[tone]} ${className}`}>
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}
