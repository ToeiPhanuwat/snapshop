// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "./route";

const fetch = vi.fn<typeof globalThis.fetch>();

function get(itemId: string) {
  return GET(new Request(`http://site/product-images/${itemId}`), { params: Promise.resolve({ itemId }) });
}

beforeEach(() => {
  vi.stubEnv("BACKEND_URL", "http://backend:8080");
  vi.stubGlobal("fetch", fetch);
  fetch.mockReset();
});

describe("GET /product-images/[itemId]", () => {
  test("passes the backend's picture on with its type and cache time", async () => {
    fetch.mockResolvedValue(
      new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
        headers: { "Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000, public, immutable" },
      }),
    );

    const response = await get("23456789012");

    expect(fetch.mock.calls[0][0]).toBe("http://backend:8080/api/product-images/23456789012");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("Cache-Control")).toBe("max-age=31536000, public, immutable");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff]));
  });

  test("answers 404 without asking the backend when the id is not an item id", async () => {
    for (const id of ["abc", "..%2Fadmin", "1.jpg", "12345678901234567890"]) {
      expect((await get(id)).status).toBe(404);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  test("keeps 404 for a missing picture and hides other backend failures", async () => {
    fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect((await get("1")).status).toBe(404);
    fetch.mockResolvedValueOnce(new Response(null, { status: 500 }));
    expect((await get("1")).status).toBe(502);
  });
});
