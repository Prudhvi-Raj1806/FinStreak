/** Splits pasted text into messages, on lines that are only "---". Blank messages are dropped. */
export function splitMessages(text: string): string[] {
  return text
    .split(/^\s*---\s*$/m)
    .map((m) => m.trim())
    .filter((m) => m !== '');
}
