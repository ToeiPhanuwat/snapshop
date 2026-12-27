import { imageFileProblem, isImageType } from "./imageFile";

/** A file the admin picked and the folder it came out of, such as "new/cream"; empty when picked by itself. */
export interface PickedFile {
  file: File;
  folder: string;
}

/** More at once make the page stutter; a folder with more is most likely the wrong one. */
export const MAX_PICTURES_AT_ONCE = 500;

export const pathOf = ({ file, folder }: PickedFile): string => (folder ? `${folder}/${file.name}` : file.name);

const isFolder = (entry: FileSystemEntry): entry is FileSystemDirectoryEntry => entry.isDirectory;
const isFile = (entry: FileSystemEntry): entry is FileSystemFileEntry => entry.isFile;

/** The folders and the single files of a drop. Call it during the drop itself: the browser empties the drag afterwards. */
export function droppedParts(drag: DataTransfer): { folders: FileSystemDirectoryEntry[]; files: PickedFile[] } {
  const folders: FileSystemDirectoryEntry[] = [];
  const files: PickedFile[] = [];
  for (const item of drag.items) {
    const entry = item.webkitGetAsEntry();
    const file = item.getAsFile();
    if (entry && isFolder(entry)) {
      folders.push(entry);
    } else if (file) {
      files.push({ file, folder: "" });
    }
  }
  return { folders, files };
}

/** Every file in the folder and in the folders inside it. Fails when any of them cannot be read. */
export async function filesIn(folder: FileSystemDirectoryEntry): Promise<PickedFile[]> {
  const entries = await entriesOf(folder);
  const own = await Promise.all(
    entries.filter(isFile).map((entry) => new Promise<File>((done, failed) => entry.file(done, failed))),
  );
  const inner = await Promise.all(entries.filter(isFolder).map(filesIn));
  return [...own.map((file) => ({ file, folder: folder.fullPath.slice(1) })), ...inner.flat()];
}

async function entriesOf(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = folder.createReader();
  const all: FileSystemEntry[] = [];
  for (;;) {
    // Chromium hands out 100 at a time; only an empty answer means that there are no more
    const some = await new Promise<FileSystemEntry[]>((done, failed) => reader.readEntries(done, failed));
    if (some.length === 0) {
      return all;
    }
    all.push(...some);
  }
}

/** The files of a folder chosen in the browser's own window. */
export function chosenFolderFiles(files: Iterable<File>): PickedFile[] {
  return [...files].map((file) => ({ file, folder: file.webkitRelativePath.split("/").slice(0, -1).join("/") }));
}

export interface SortedFiles {
  pictures: PickedFile[];
  /** Why each of the others cannot be used. */
  refused: string[];
  /** Paths of files in a folder that are no pictures: a folder holds such files without anyone having picked them. */
  skipped: string[];
}

/** Sorts what can be used from what cannot; takes none of them when there are too many pictures. */
export function sortPicked(picked: PickedFile[]): SortedFiles | { tooMany: number } {
  const pictureCount = picked.filter(({ file }) => isImageType(file.type)).length;
  if (pictureCount > MAX_PICTURES_AT_ONCE) {
    return { tooMany: pictureCount };
  }
  const sorted: SortedFiles = { pictures: [], refused: [], skipped: [] };
  for (const one of picked) {
    const { type, size } = one.file;
    const problem = imageFileProblem({ name: pathOf(one), type, size });
    if (!problem) {
      sorted.pictures.push(one);
    } else if (one.folder && !isImageType(type)) {
      sorted.skipped.push(pathOf(one));
    } else {
      sorted.refused.push(problem);
    }
  }
  return sorted;
}
