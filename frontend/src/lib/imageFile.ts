/** Picture files an admin may upload; the backend checks the file's own bytes again. */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const isImageType = (type: string): boolean => (IMAGE_TYPES as readonly string[]).includes(type);

/** Why a chosen file cannot be uploaded, or null when it can. */
export function imageFileProblem(file: { name: string; type: string; size: number }): string | null {
  if (!isImageType(file.type)) {
    return `ไฟล์ "${file.name}" ไม่รองรับ (รองรับเฉพาะ JPG, PNG, WEBP)`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `ไฟล์ "${file.name}" มีขนาดใหญ่เกิน 5MB`;
  }
  return null;
}

/** The file name without its extension, trimmed: "23456789012.jpg" → "23456789012". */
export function itemIdTextOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return (dot > 0 ? fileName.slice(0, dot) : fileName).trim();
}

/** An item id is digits only; anything else (letters, a sign, too large to be exact) is not one. */
export function parseItemId(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const id = Number(trimmed);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1024 ** 3) {
    return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  }
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}
