import { describe, expect, test } from "vitest";
import { imageTarget } from "@/test/fixtures";
import { answerFor, idToAsk, isWaiting, queueOf, rivalsOf, rivalsTogether, type PictureState, type QueuedPicture } from "./imageQueue";

let nextId = 0;
const queued = (idText: string, state: PictureState, fileName = `${idText}.jpg`): QueuedPicture => ({
  id: nextId++,
  file: new File(["x"], fileName, { type: "image/jpeg" }),
  folder: "",
  previewUrl: "blob:x",
  idText,
  state,
});
const target = (itemId: number) => imageTarget({ itemId });
const found = (itemId: number) => queued(String(itemId), { name: "found", target: target(itemId) });
const failed = (itemId: number) => queued(String(itemId), { name: "failed", target: target(itemId), reason: "disk full" });
const done = (itemId: number) => queued(String(itemId), { name: "done", target: target(itemId) });

describe("idToAsk", () => {
  test("is the item id a picture is still to be checked for", () => {
    expect(idToAsk(queued("111", { name: "checking" }))).toBe(111);
    expect(idToAsk(queued("IMG_2041", { name: "checking" }))).toBeNull();
  });
});

describe("answerFor", () => {
  const known = [target(111)];

  test("tells a known item from an unknown one", () => {
    expect(answerFor("111", known)).toEqual({ name: "found", target: known[0] });
    expect(answerFor("999", known)).toEqual({ name: "unknown" });
  });

  test("does not call an item unknown when the system gave no answer", () => {
    expect(answerFor("111", null)).toEqual({ name: "unanswered" });
  });

  test("needs no answer to know that a text is no item id", () => {
    expect(answerFor("IMG_2041", null)).toEqual({ name: "unknown" });
    expect(answerFor("", null)).toEqual({ name: "unknown" });
  });
});

describe("queueOf", () => {
  const groupsOf = (...pictures: QueuedPicture[]) => queueOf(pictures).map((row) => row.group);

  test("puts every state in the group it is counted in", () => {
    expect(
      groupsOf(
        queued("1", { name: "checking" }),
        queued("2", { name: "unanswered" }),
        queued("3", { name: "unknown" }),
        found(4),
        queued("5", { name: "importing", target: target(5) }),
        failed(6),
        done(7),
      ),
    ).toEqual(["checking", "fix", "fix", "ready", "ready", "failed", "done"]);
  });

  test("holds back pictures of one item until one of them is chosen", () => {
    const rows = queueOf([found(111), found(222), failed(111)]);
    expect(rows.map((row) => row.group)).toEqual(["fix", "ready", "fix"]);
    expect(rows.map((row) => row.sameItem)).toEqual([2, 1, 2]);
  });

  test("does not take pictures without a known item for pictures of one item", () => {
    const rows = queueOf([queued("888", { name: "checking" }), queued("999", { name: "checking" }), done(111), done(111)]);
    expect(rows.map((row) => row.group)).toEqual(["checking", "checking", "done", "done"]);
    expect(rows.map((row) => row.sameItem)).toEqual([0, 0, 0, 0]);
  });

  test("lets an item get another picture after one was imported", () => {
    expect(groupsOf(done(111), found(111))).toEqual(["done", "ready"]);
  });
});

describe("rivalsOf", () => {
  test("are the other pictures waiting for the same item", () => {
    const chosen = found(111);
    const rival = failed(111);
    const pictures = [done(111), chosen, rival, found(222), queued("999", { name: "unknown" })];
    expect(rivalsOf(chosen, pictures)).toEqual([rival]);
  });

  test("are none for a picture whose item is not known", () => {
    const unknown = queued("999", { name: "unknown" });
    expect(rivalsOf(unknown, [unknown, queued("888", { name: "unknown" }), done(111)])).toEqual([]);
  });
});

describe("isWaiting", () => {
  test("is true for what an import would send: the ready ones and those that failed", () => {
    const rows = queueOf([found(1), failed(2), done(3), queued("4", { name: "unknown" }), queued("5", { name: "checking" })]);
    expect(rows.map(isWaiting)).toEqual([true, true, false, false, false]);
  });
});

describe("rivalsTogether", () => {
  test("puts the pictures of one item next to each other, before the ones that have no rival", () => {
    const unknown = queued("999", { name: "unknown" });
    const pictures = [unknown, found(111), found(222), found(333), failed(111), found(222), found(111)];
    const rows = queueOf(pictures).filter((row) => row.group === "fix");
    expect(rivalsTogether(rows).map((row) => row.picture)).toEqual([1, 4, 6, 2, 5, 0].map((i) => pictures[i]));
  });
});
