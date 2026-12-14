export interface TransactionTag {
  id: string;
  label: string;
  emoji: string;
}

export const PREDEFINED_TAGS: TransactionTag[] = [
  { id: 'family', label: 'Family', emoji: '👨‍👩‍👧' },
  { id: 'friends', label: 'Friends', emoji: '👫' },
  { id: 'colleagues', label: 'Colleagues', emoji: '💼' },
  { id: 'team_members', label: 'Team Members', emoji: '👥' },
  { id: 'self', label: 'Self', emoji: '🙋' },
  { id: 'others', label: 'Others', emoji: '🌐' },
];

/** Built-in tag first, then the user's own tags. */
export function resolveTag(id: string | null | undefined, custom: TransactionTag[]): TransactionTag | null {
  if (!id) return null;
  return PREDEFINED_TAGS.find((t) => t.id === id) ?? custom.find((t) => t.id === id) ?? null;
}

export function isBuiltInTag(id: string): boolean {
  return PREDEFINED_TAGS.some((t) => t.id === id);
}

export type AddTagResult = { ok: true; tags: TransactionTag[] } | { ok: false; error: string };

/** Adds the user's own tag. Labels must be non-blank and not clash with a built-in or existing tag. */
export function addCustomTag(
  custom: readonly TransactionTag[],
  draft: { label: string; emoji: string },
  newId: string,
): AddTagResult {
  const label = draft.label.trim();
  if (label === '') return { ok: false, error: 'Give the tag a name.' };
  const key = label.toLowerCase();
  const taken = [...PREDEFINED_TAGS, ...custom].some((t) => t.label.trim().toLowerCase() === key);
  if (taken) return { ok: false, error: 'A tag with this name already exists.' };
  const emoji = draft.emoji.trim() === '' ? '🏷️' : draft.emoji.trim();
  return { ok: true, tags: [...custom, { id: newId, label, emoji }] };
}
