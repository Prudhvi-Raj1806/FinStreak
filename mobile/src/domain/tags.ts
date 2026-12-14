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
