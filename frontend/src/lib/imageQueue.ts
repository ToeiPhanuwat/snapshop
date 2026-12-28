import type { ProductImageTarget } from "@/types/api";
import { parseItemId } from "./imageFile";
import type { PickedFile } from "./pictureFolder";

/** Where a picture stands. Only the states in which its item is known carry the item, as it was before the import. */
export type PictureState =
  | { name: "checking" }
  /** The system did not answer, so nothing is known about the id. */
  | { name: "unanswered" }
  /** No such item, or the text is no item id. */
  | { name: "unknown" }
  | { name: "found"; target: ProductImageTarget }
  | { name: "importing"; target: ProductImageTarget }
  | { name: "done"; target: ProductImageTarget }
  | { name: "failed"; target: ProductImageTarget; reason: string };

export interface QueuedPicture extends PickedFile {
  id: number;
  previewUrl: string;
  /** What the admin sees as the item id; from the file name until it is corrected. */
  idText: string;
  state: PictureState;
}

export type PictureGroup = "checking" | "ready" | "fix" | "done" | "failed";

/** A picture of the list with what follows from the others in it. */
export interface QueueRow {
  picture: QueuedPicture;
  group: PictureGroup;
  /** How many pictures wait for this one's item, itself included; 0 when it waits for none. */
  sameItem: number;
}

const GROUP: Record<PictureState["name"], PictureGroup> = {
  checking: "checking",
  unanswered: "fix",
  unknown: "fix",
  found: "ready",
  importing: "ready",
  done: "done",
  failed: "failed",
};

export const targetOf = ({ state }: QueuedPicture): ProductImageTarget | null => ("target" in state ? state.target : null);

/** The item a picture is still to be imported for. */
const awaitedItem = (picture: QueuedPicture): number | null =>
  picture.state.name === "done" ? null : (targetOf(picture)?.itemId ?? null);

export const idToAsk = (picture: QueuedPicture): number | null => parseItemId(picture.idText);

/** @param known the items found among the ids asked for, null when the system did not answer */
export function answerFor(idText: string, known: ProductImageTarget[] | null): PictureState {
  const itemId = parseItemId(idText);
  if (itemId === null) {
    return { name: "unknown" };
  }
  if (!known) {
    return { name: "unanswered" };
  }
  const target = known.find((item) => item.itemId === itemId);
  return target ? { name: "found", target } : { name: "unknown" };
}

export function queueOf(pictures: QueuedPicture[]): QueueRow[] {
  const perItem = new Map<number, number>();
  for (const item of pictures.map(awaitedItem)) {
    if (item !== null) {
      perItem.set(item, (perItem.get(item) ?? 0) + 1);
    }
  }
  return pictures.map((picture) => {
    const item = awaitedItem(picture);
    const sameItem = item === null ? 0 : (perItem.get(item) ?? 0);
    return { picture, sameItem, group: sameItem > 1 ? "fix" : GROUP[picture.state.name] };
  });
}

/** Pictures of one item next to each other so that they can be compared, before the ones that have no rival. */
export function rivalsTogether(rows: QueueRow[]): QueueRow[] {
  const perItem = new Map<number, QueueRow[]>();
  const others: QueueRow[] = [];
  for (const row of rows) {
    const item = row.sameItem > 1 ? awaitedItem(row.picture) : null;
    if (item === null) {
      others.push(row);
    } else {
      perItem.set(item, [...(perItem.get(item) ?? []), row]);
    }
  }
  return [...perItem.values(), others].flat();
}

/** The other pictures waiting for the same item: an item keeps one picture, so choosing one drops these. */
export function rivalsOf(chosen: QueuedPicture, pictures: QueuedPicture[]): QueuedPicture[] {
  const item = awaitedItem(chosen);
  return pictures.filter((other) => item !== null && other.id !== chosen.id && awaitedItem(other) === item);
}

/** Whether an import would send this row. */
export const isWaiting = ({ group }: QueueRow): boolean => group === "ready" || group === "failed";
