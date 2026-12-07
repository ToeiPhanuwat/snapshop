import { ProductImage } from "@/components/product/ProductImage";

/** An item's picture, small, beside its row in an admin list: the same picture and placeholder as the user site. */
export function ItemThumbnail({ src, alt }: { src: string | null; alt: string }) {
  return (
    <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-zinc-200">
      <ProductImage src={src} alt={alt} />
    </div>
  );
}
