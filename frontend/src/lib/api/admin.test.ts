// @vitest-environment node
import { headers } from "next/headers";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  addKeyword,
  confirmImageReview,
  confirmItemReview,
  confirmRuleGroup,
  checkFeed,
  deleteFeed,
  getAdminProduct,
  getAdminProducts,
  getAdminTypes,
  getTypeStatusCounts,
  getFeedChecks,
  getFeedLoads,
  getFeedState,
  getImageTargets,
  getItemReviews,
  getKeywords,
  getLatestImports,
  getMissingImages,
  getProductStatusCounts,
  getRecentImports,
  getImageReviews,
  getReviewCounts,
  getRuleGroups,
  importFile,
  loadFeed,
  markDiscontinued,
  moveProduct,
  previewImport,
  reactivate,
  resolveReview,
  uploadProductImage,
} from "./admin";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

const adminLogin = "Basic " + Buffer.from("admin:s3cret").toString("base64");
const fetch = vi.fn<typeof globalThis.fetch>();

/** The browser's request to the Next.js server carries this Authorization header. */
function callerSends(authorization: string | null) {
  vi.mocked(headers).mockResolvedValue(new Headers(authorization ? { authorization } : {}) as never);
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** The URL, method and headers of the n-th backend call. */
function backendCall(n = 0) {
  const [url, init] = fetch.mock.calls[n];
  return { url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body };
}

beforeEach(() => {
  vi.stubEnv("ADMIN_USERNAME", "admin");
  vi.stubEnv("ADMIN_PASSWORD", "s3cret");
  vi.stubEnv("BACKEND_URL", "http://backend:8080");
  vi.stubGlobal("fetch", fetch);
  fetch.mockReset();
  callerSends(adminLogin);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getAdminProduct", () => {
  test("asks for one item as the admin", async () => {
    fetch.mockResolvedValue(json(200, { product: { itemId: 1001 } }));
    expect(await getAdminProduct("1001")).toEqual({ product: { itemId: 1001 } });
    expect(backendCall().url).toBe("http://backend:8080/api/admin/products/1001");
    expect(backendCall().headers.get("authorization")).toBe(adminLogin);
  });

  test("an item that does not exist is null; any other failure is an error", async () => {
    fetch.mockResolvedValueOnce(json(404, { detail: "ไม่พบสินค้า 1001" }));
    expect(await getAdminProduct("1001")).toBeNull();
    fetch.mockResolvedValueOnce(json(500, {}));
    await expect(getAdminProduct("1001")).rejects.toThrow("Backend 500");
  });

  test("a caller without the login never reaches the backend", async () => {
    callerSends(null);
    await expect(getAdminProduct("1001")).rejects.toThrow("Unauthorized");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("admin gate", () => {
  test.each([
    ["no login", null],
    ["a wrong login", "Basic " + Buffer.from("admin:guess").toString("base64")],
  ])("refuses a caller with %s before asking the backend", async (_, authorization) => {
    callerSends(authorization);
    await expect(getRecentImports()).rejects.toThrow("Unauthorized");
    await expect(loadFeed()).rejects.toThrow("Unauthorized");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("sends the admin's own login to the backend", async () => {
    fetch.mockResolvedValue(json(200, []));
    await getRecentImports();
    expect(backendCall().headers.get("Authorization")).toBe(adminLogin);
  });
});

describe("reads", () => {
  test("getAdminProducts filters and pages on the backend, leaving out empty fields", async () => {
    fetch.mockResolvedValue(json(200, { items: [], page: 0, size: 100, total: 0 }));
    await getAdminProducts({ status: "REVIEW", name: "sun", shop: "", page: 2, size: 75 });
    expect(backendCall().url).toBe("http://backend:8080/api/admin/products?status=REVIEW&name=sun&page=2&size=75");
  });

  test("getProductStatusCounts counts what the same search finds", async () => {
    fetch.mockResolvedValue(json(200, { OK: 3 }));
    expect(await getProductStatusCounts({ shop: "a", shopType: "MALL" })).toEqual({ OK: 3 });
    expect(backendCall().url).toBe("http://backend:8080/api/admin/products/status-counts?shop=a&shopType=MALL");
  });

  test("getAdminTypes searches the groups in the chosen order and leaves empty fields out", async () => {
    fetch.mockResolvedValue(json(200, { items: [], page: 1, size: 25, total: 0 }));
    await getAdminTypes({ name: "toner", code: "", kind: "RULE", status: "", sort: "ACTIVE_DESC", page: 1, size: 25 });
    expect(backendCall().url).toBe(
      "http://backend:8080/api/admin/product-types?name=toner&kind=RULE&sort=ACTIVE_DESC&page=1&size=25",
    );
  });

  test("getTypeStatusCounts counts what the same search finds", async () => {
    fetch.mockResolvedValue(json(200, { ON_SITE: 3 }));
    expect(await getTypeStatusCounts({ name: "toner", kind: "NAME" })).toEqual({ ON_SITE: 3 });
    expect(backendCall().url).toBe("http://backend:8080/api/admin/product-types/status-counts?name=toner&kind=NAME");
  });

  test.each([
    ["getRecentImports", getRecentImports, "/api/admin/imports"],
    ["getFeedState", getFeedState, "/api/admin/feed"],
    ["getKeywords", getKeywords, "/api/admin/keywords"],
    ["getMissingImages", getMissingImages, "/api/admin/missing-images"],
    ["getRuleGroups", getRuleGroups, "/api/admin/rule-groups"],
    ["getItemReviews", getItemReviews, "/api/admin/item-reviews"],
    ["getImageReviews", getImageReviews, "/api/admin/image-reviews"],
    ["getReviewCounts", getReviewCounts, "/api/admin/review-counts"],
    ["getLatestImports", getLatestImports, "/api/admin/imports/latest"],
  ] as const)("%s returns what the backend lists", async (_, read, path) => {
    fetch.mockResolvedValue(json(200, [{ id: 1 }]));
    expect(await read()).toEqual([{ id: 1 }]);
    expect(backendCall()).toMatchObject({ url: `http://backend:8080${path}`, method: "GET" });
  });

  test.each([
    ["getFeedChecks", getFeedChecks, "checks"],
    ["getFeedLoads", getFeedLoads, "loads"],
  ] as const)("%s asks for one page of the history", async (_, read, path) => {
    fetch.mockResolvedValue(json(200, { items: [], page: 2, size: 25, total: 51 }));
    expect(await read({ page: 2, size: 25 })).toMatchObject({ total: 51 });
    expect(backendCall().url).toBe(`http://backend:8080/api/admin/feed/${path}?page=2&size=25`);
  });

  test("a failed read throws to the error page", async () => {
    fetch.mockResolvedValue(json(500, { detail: "DB ล่ม" }));
    await expect(getRecentImports()).rejects.toThrow("Backend 500 for /api/admin/imports: DB ล่ม");
  });

  test("a failed read without a reason still names the status", async () => {
    fetch.mockResolvedValue(json(502, {}));
    await expect(getFeedState()).rejects.toThrow(/^Backend 502 for \/api\/admin\/feed: $/);
  });
});

describe("writes", () => {
  test("importFile uploads the file as form data", async () => {
    fetch.mockResolvedValue(json(200, { batchId: 1 }));
    const csv = new File(["รหัสสินค้า\n1"], "drpong.csv", { type: "text/csv" });

    expect(await importFile(csv, "EUCERIN")).toEqual({ ok: true, data: { batchId: 1 } });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/imports", method: "POST" });
    expect(((call.body as FormData).get("file") as File).name).toBe("drpong.csv");
    expect((call.body as FormData).get("category")).toBe("EUCERIN");
    expect(call.headers.get("Authorization")).toBe(adminLogin);
  });

  test("uploadProductImage puts the picture under the item id as form data", async () => {
    fetch.mockResolvedValue(json(200, { itemId: 42 }));
    const picture = new File([new Uint8Array([0xff, 0xd8, 0xff])], "42.jpg", { type: "image/jpeg" });

    expect(await uploadProductImage(42, picture)).toEqual({ ok: true, data: { itemId: 42 } });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/product-images/42", method: "PUT" });
    expect(((call.body as FormData).get("file") as File).name).toBe("42.jpg");
    expect(call.headers.get("Authorization")).toBe(adminLogin);
  });

  test("getImageTargets asks for every id, and asks nothing for none", async () => {
    fetch.mockResolvedValue(json(200, [{ itemId: 1 }]));
    expect(await getImageTargets([1, 2])).toEqual([{ itemId: 1 }]);
    expect(backendCall().url).toBe("http://backend:8080/api/admin/product-images?itemIds=1&itemIds=2");

    fetch.mockClear();
    expect(await getImageTargets([])).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  test("confirmRuleGroup sends the ticked name groups as JSON", async () => {
    fetch.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await confirmRuleGroup("PT 3", ["PT000011"])).toEqual({ ok: true, data: undefined });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/rule-groups/PT%203/confirm", method: "POST" });
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe(adminLogin);
    expect(JSON.parse(call.body as string)).toEqual({ mergeTypeCodes: ["PT000011"] });
  });

  test("confirmItemReview sends the group chosen for the item", async () => {
    fetch.mockResolvedValue(json(200, { itemId: 57, status: "OK" }));
    expect(await confirmItemReview(57, "PT000002")).toEqual({ ok: true, data: { itemId: 57, status: "OK" } });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/item-reviews/57/confirm", method: "POST" });
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body as string)).toEqual({ productTypeCode: "PT000002" });
  });

  test("confirmImageReview sends the picture the admin saw and the items to use it", async () => {
    fetch.mockResolvedValue(new Response(null, { status: 204 }));
    const confirmed = { pictureItemId: 1, version: 3, items: [{ itemId: 2, recordedImageUrl: null }] };
    expect(await confirmImageReview(confirmed)).toEqual({ ok: true, data: undefined });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/image-reviews/confirm", method: "POST" });
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body as string)).toEqual(confirmed);
  });

  test("addKeyword sends the keyword as JSON", async () => {
    fetch.mockResolvedValue(json(200, { code: "EUCERIN", name: "Eucerin" }));
    const keyword = { code: "EUCERIN", name: "Eucerin", categoryCode: "BEAUTY" };
    expect(await addKeyword(keyword)).toEqual({ ok: true, data: { code: "EUCERIN", name: "Eucerin" } });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/keywords", method: "POST" });
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body as string)).toEqual(keyword);
  });

  test("moveProduct sends the new group as JSON", async () => {
    fetch.mockResolvedValue(json(200, {}));
    await moveProduct(1001, "PT000002");
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/products/1001/move", method: "POST" });
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe(adminLogin);
    expect(JSON.parse(call.body as string)).toEqual({ productTypeCode: "PT000002" });
  });

  test.each([
    ["resolveReview", () => resolveReview(1001), "/api/admin/products/1001/resolve"],
    ["markDiscontinued", () => markDiscontinued(1001), "/api/admin/products/1001/deactivate"],
    ["reactivate", () => reactivate(1001), "/api/admin/products/1001/reactivate"],
    ["loadFeed", () => loadFeed(), "/api/admin/feed/file"],
    ["checkFeed", () => checkFeed(), "/api/admin/feed/checks"],
  ] as const)("%s posts to the backend", async (_, write, path) => {
    fetch.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await write()).toEqual({ ok: true, data: undefined });
    expect(backendCall()).toMatchObject({ url: `http://backend:8080${path}`, method: "POST" });
  });

  test("previewImport uploads the file to be previewed only", async () => {
    fetch.mockResolvedValue(json(200, { fileName: "a b.csv" }));
    expect(await previewImport(new File(["x"], "a b.csv"), "DRPONG")).toEqual({ ok: true, data: { fileName: "a b.csv" } });
    const call = backendCall();
    expect(call).toMatchObject({ url: "http://backend:8080/api/admin/imports/preview", method: "POST" });
    expect(((call.body as FormData).get("file") as File).name).toBe("a b.csv");
    expect((call.body as FormData).get("category")).toBe("DRPONG");
  });

  test("deleteFeed deletes the stored file", async () => {
    fetch.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await deleteFeed()).toEqual({ ok: true, data: undefined });
    expect(backendCall()).toMatchObject({ url: "http://backend:8080/api/admin/feed/file", method: "DELETE" });
  });

  test("a refused write is returned to the caller, not thrown", async () => {
    fetch.mockResolvedValue(json(409, { detail: "มีการดึงอยู่แล้ว" }));
    expect(await loadFeed()).toEqual({ ok: false, status: 409, problem: { detail: "มีการดึงอยู่แล้ว" } });
  });
});
