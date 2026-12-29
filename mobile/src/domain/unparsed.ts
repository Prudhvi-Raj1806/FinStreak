/**
 * A pasted bank text that looked like a transaction but could not be read
 * fully, kept so it can be entered by hand or dismissed.
 */
export interface UnparsedMessage {
  id: string;
  body: string;
  receivedAt: Date | null;
}
