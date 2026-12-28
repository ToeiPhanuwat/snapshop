import { describe, expect, test } from "vitest";
import { dragOf, fileInFolder, folderOf } from "@/test/fixtures";
import { MAX_IMAGE_BYTES } from "./imageFile";
import { chosenFolderFiles, droppedParts, filesIn, MAX_PICTURES_AT_ONCE, pathOf, sortPicked, type PickedFile } from "./pictureFolder";

const jpg = (name: string, size = 1) => new File([new Uint8Array(size)], name, { type: "image/jpeg" });
const other = (name: string) => new File(["x"], name);
const partsOf = (...things: Parameters<typeof dragOf>) => droppedParts(dragOf(...things) as unknown as DataTransfer);
const loose = (...files: File[]): PickedFile[] => files.map((file) => ({ file, folder: "" }));
const inFolder = (folder: string, ...files: File[]): PickedFile[] => files.map((file) => ({ file, folder }));

describe("droppedParts", () => {
  test("tells the folders of a drop from the files beside them", () => {
    const single = jpg("1.jpg");
    const { folders, files } = partsOf(folderOf("new"), single, folderOf("old"));
    expect(folders.map((folder) => folder.name)).toEqual(["new", "old"]);
    expect(files).toEqual([{ file: single, folder: "" }]);
  });

  test("leaves out the texts that come along with a picture from another site", () => {
    const picture = jpg("1.jpg");
    const drag = dragOf(picture);
    const text = { kind: "string", webkitGetAsEntry: () => null, getAsFile: () => null };
    const { folders, files } = droppedParts({ ...drag, items: [text, ...drag.items] } as unknown as DataTransfer);
    expect(folders).toEqual([]);
    expect(files).toEqual([{ file: picture, folder: "" }]);
  });
});

describe("filesIn", () => {
  const read = (...things: Parameters<typeof dragOf>) => filesIn(partsOf(...things).folders[0]);

  test("finds the files of every folder inside, and says which folder each came from", async () => {
    const found = await read(folderOf("new", jpg("1.jpg"), folderOf("cream", folderOf("old", jpg("2.jpg")), other("list.xlsx"))));
    expect(found.map(pathOf)).toEqual(["new/1.jpg", "new/cream/list.xlsx", "new/cream/old/2.jpg"]);
  });

  test("goes on until the browser has handed out a large folder", async () => {
    const found = await read(folderOf("new", ...Array.from({ length: 250 }, (_, i) => jpg(`${i + 1}.jpg`))));
    expect(found).toHaveLength(250);
  });

  test("finds nothing in an empty folder", async () => {
    expect(await read(folderOf("new"))).toEqual([]);
  });

  test("fails when a folder inside cannot be read, rather than leaving its pictures out", async () => {
    await expect(read(folderOf("new", jpg("1.jpg"), { ...folderOf("gone"), broken: true }))).rejects.toThrow("gone");
  });
});

describe("chosenFolderFiles", () => {
  test("reads the folder of each file from its path", () => {
    const files = [fileInFolder("new/1.jpg"), fileInFolder("new/cream/2.jpg")];
    expect(chosenFolderFiles(files)).toEqual([
      { file: files[0], folder: "new" },
      { file: files[1], folder: "new/cream" },
    ]);
  });
});

describe("sortPicked", () => {
  test("skips what is not a picture in a folder, and refuses it when it was picked by itself", () => {
    const picture = jpg("1.jpg");
    const picked = [...loose(other("a.pdf")), ...inFolder("new/cream", picture, other("Thumbs.db"))];
    expect(sortPicked(picked)).toEqual({
      pictures: [{ file: picture, folder: "new/cream" }],
      refused: ['ไฟล์ "a.pdf" ไม่รองรับ (รองรับเฉพาะ JPG, PNG, WEBP)'],
      skipped: ["new/cream/Thumbs.db"],
    });
  });

  test("names a picture that is too large, in a folder too", () => {
    const large = jpg("1.jpg", MAX_IMAGE_BYTES + 1);
    expect(sortPicked([...loose(large), ...inFolder("new", large)])).toEqual({
      pictures: [],
      refused: ['ไฟล์ "1.jpg" มีขนาดใหญ่เกิน 5MB', 'ไฟล์ "new/1.jpg" มีขนาดใหญ่เกิน 5MB'],
      skipped: [],
    });
  });

  test("takes as many pictures as are allowed at once, other files not counted", () => {
    const allowed = inFolder("new", ...Array.from({ length: MAX_PICTURES_AT_ONCE }, (_, i) => jpg(`${i + 1}.jpg`)));
    expect(sortPicked([...allowed, ...inFolder("new", other("Thumbs.db"))])).toMatchObject({ pictures: { length: 500 } });
    expect(sortPicked([...allowed, ...loose(jpg("one-more.jpg"))])).toEqual({ tooMany: 501 });
  });
});
