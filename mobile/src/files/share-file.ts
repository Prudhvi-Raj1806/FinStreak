/** The browser version: a text file is downloaded, and a PDF is made in the print window ("Save as PDF"). */
export async function shareTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Prints the page from a hidden frame, so only the report is printed and not the app around it. */
export async function sharePdf(filename: string, html: string): Promise<void> {
  const frame = document.createElement('iframe');
  frame.title = filename;
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  await new Promise<void>((resolve) => {
    frame.onload = () => resolve();
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
  const view = frame.contentWindow;
  if (!view) {
    frame.remove();
    throw new Error('The browser blocked the print window.');
  }
  view.onafterprint = () => frame.remove();
  view.focus();
  view.print();
}
