import { unstable_rethrow } from "next/navigation";

/** What was read, or null when that failed, for a page that can do without it; the failure is logged. */
export async function orNull<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
}
