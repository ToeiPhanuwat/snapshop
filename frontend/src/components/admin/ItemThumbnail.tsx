import { ProductImage } from "@/components/product/ProductImage";
import { picturePlaceholder } from "@/components/ui/styles";

/**
 * An item's picture, small, beside its row in an admin list: the same picture and placeholder as the user site.
 *
 * @param themed for a dark or light surface; without it the colours are for a white card
 */
export function ItemThumbnail({ src, alt, themed = false }: { src: string | null; alt: string; themed?: boolean }) {
  return (
    <div
      className={`size-16 shrink-0 overflow-hidden bg-white ${themed ? "rounded-xl border border-slate-700 light:border-slate-200" : "rounded-lg ring-1 ring-zinc-200"}`}
    >
      <ProductImage src={src} alt={alt} placeholderClassName={themed ? picturePlaceholder : undefined} />
    </div>
  );
}
