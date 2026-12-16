import type { ReactNode } from "react";

/** A link to the shop's own page for the offer; affiliate links are marked as such. */
export function ShopLink({
  href,
  className,
  label,
  children,
}: {
  href: string;
  className: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer sponsored" aria-label={label} className={className}>
      {children}
    </a>
  );
}
