/**
 * The PIN lock covers the app, and unloads its screens, whenever the app leaves
 * the front. That also happens when the app itself opens a window of the system:
 * the file picker, Google's account picker, the payment window or a permission
 * question. Wrap those calls in forSystemScreen, so the screen that asked is
 * still there for the answer.
 */

/** After this long away, the app locks on return even when it opened the window itself. */
export const MAX_AWAY_MS = 2 * 60 * 1000;

let open = 0;

/** Runs [action], which shows a window of the system, without the app locking behind it. */
export async function forSystemScreen<T>(action: () => Promise<T>): Promise<T> {
  open++;
  try {
    return await action();
  } finally {
    open--;
  }
}

export function systemScreenOpen(): boolean {
  return open > 0;
}
