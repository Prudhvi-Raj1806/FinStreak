import { addCustomTag, PREDEFINED_TAGS, type TransactionTag } from '../tags';

describe('addCustomTag', () => {
  it('adds a tag with its emoji', () => {
    const r = addCustomTag([], { label: '  Gym buddies ', emoji: '🏋️' }, 't1');
    expect(r).toEqual({ ok: true, tags: [{ id: 't1', label: 'Gym buddies', emoji: '🏋️' }] });
  });

  it('uses a default emoji when none is given', () => {
    const r = addCustomTag([], { label: 'Gym', emoji: '  ' }, 't1');
    expect(r.ok && r.tags[0].emoji).toBe('🏷️');
  });

  it('refuses a blank label', () => {
    expect(addCustomTag([], { label: ' ', emoji: '' }, 't1')).toEqual({ ok: false, error: 'Give the tag a name.' });
  });

  it('refuses a label used by a built-in or existing tag, ignoring case', () => {
    expect(addCustomTag([], { label: 'family', emoji: '' }, 't1').ok).toBe(false);
    const existing: TransactionTag = { id: 'a', label: 'Gym', emoji: '🏋️' };
    expect(addCustomTag([existing], { label: 'GYM', emoji: '' }, 't1').ok).toBe(false);
  });

  it('leaves the built-in tags untouched', () => {
    expect(PREDEFINED_TAGS).toHaveLength(6);
  });
});
