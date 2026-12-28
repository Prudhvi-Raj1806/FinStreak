/** Browsers cannot show a notification at a set time while the page is closed, so the web has no reminder. */
export async function askToNotify(): Promise<boolean> {
  return false;
}
export async function scheduleReminder(_at: Date): Promise<void> {}
export async function cancelReminder(): Promise<void> {}
