import { backendUrl } from "@/lib/api/http";

/**
 * Pictures an admin uploaded, served to the browser from the backend (the browser never calls the backend).
 * The link carries the picture's version, so the backend's long cache time is safe.
 */
export async function GET(_request: Request, ctx: RouteContext<"/product-images/[itemId]">) {
  const { itemId } = await ctx.params;
  if (!/^\d{1,19}$/.test(itemId)) {
    return new Response(null, { status: 404 });
  }
  const upstream = await fetch(backendUrl(`/api/product-images/${itemId}`), { cache: "no-store" });
  if (!upstream.ok) {
    return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
      "Cache-Control": upstream.headers.get("cache-control") ?? "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
