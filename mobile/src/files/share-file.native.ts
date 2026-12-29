import { Directory, File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { forSystemScreen } from '@/auth/away';

/**
 * Hands a file to the phone's share sheet, where it can be saved or sent. The
 * file is made in a private folder that is emptied before each export, so old
 * reports are not left behind.
 */
function exportFile(filename: string): File {
  const folder = new Directory(Paths.cache, 'exports');
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  return new File(folder, filename);
}

/** Shares text, such as a CSV, as a file with this name. */
export async function shareTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  const file = exportFile(filename);
  file.create();
  await file.write(content);
  await forSystemScreen(() => shareAsync(file.uri, { mimeType, dialogTitle: filename }));
}

/** Turns a page of HTML into an A4 PDF and shares it with this name. */
export async function sharePdf(filename: string, html: string): Promise<void> {
  const printed = new File((await printToFileAsync({ html, width: 595, height: 842 })).uri);
  const file = exportFile(filename);
  await printed.move(file);
  await forSystemScreen(() => shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: filename }));
}
