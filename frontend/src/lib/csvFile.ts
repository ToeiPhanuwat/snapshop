import { formatBytes } from "./imageFile";

const MAX_MB = 5;

/** The largest file the page sends. It stays below `serverActions.bodySizeLimit` in next.config.ts. */
export const MAX_CSV_BYTES = MAX_MB * 1024 * 1024;
export const CSV_LIMIT = `${MAX_MB} MB`;

/**
 * Why the chosen files cannot be previewed, or null when they can. The name decides, not the type: on Windows with
 * Excel a .csv file has the type application/vnd.ms-excel.
 */
export function csvFileProblem(files: readonly { name: string; size: number }[]): string | null {
  if (files.length > 1) {
    return `วางได้ครั้งละ 1 ไฟล์ (วางมา ${files.length} ไฟล์) ยังไม่ได้เปลี่ยนอะไร`;
  }
  for (const { name, size } of files) {
    if (!/\.csv$/i.test(name)) {
      return `ไฟล์ "${name}" ไม่ใช่ .csv — ถ้าเป็นไฟล์ Excel ให้บันทึกเป็น CSV UTF-8 ก่อน`;
    }
    if (size > MAX_CSV_BYTES) {
      return `ไฟล์ "${name}" ใหญ่ ${formatBytes(size)} เกิน ${CSV_LIMIT}`;
    }
  }
  return null;
}
