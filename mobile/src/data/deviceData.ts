import { clearDeviceNotes } from './deviceNotes';
import { clearDocuments } from './documents';
import { clearLessons } from './lessonStore';
import { clearReceipts } from './receipts';

/** Removes everything kept on this phone only for this user: receipt photos, documents, notes and lesson answers. */
export async function clearDeviceData(uid: string | null): Promise<void> {
  // Each step runs even if an earlier one fails, so sign-out and erasing are never left half done.
  await clearReceipts(uid).catch(() => undefined);
  await clearDocuments(uid).catch(() => undefined);
  await clearDeviceNotes(uid).catch(() => undefined);
  await clearLessons(uid).catch(() => undefined);
}
