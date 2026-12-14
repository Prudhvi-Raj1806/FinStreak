import { ME, addFriend, memberName, type SplitFriend } from '../split';

const asha: SplitFriend = { id: 'f1', name: 'Asha' };

describe('addFriend', () => {
  it('adds a friend with a trimmed name', () => {
    expect(addFriend([], '  Ravi ', 'f2')).toEqual({ ok: true, friends: [{ id: 'f2', name: 'Ravi' }] });
  });

  it('refuses a blank name', () => {
    expect(addFriend([], '  ', 'f2')).toEqual({ ok: false, error: 'Enter a name.' });
  });

  it('refuses a name that is already a friend, ignoring case', () => {
    expect(addFriend([asha], 'asha', 'f2').ok).toBe(false);
  });
});

describe('memberName', () => {
  it('says You for me and the friend name otherwise', () => {
    expect(memberName(ME, [asha])).toBe('You');
    expect(memberName('f1', [asha])).toBe('Asha');
    expect(memberName('gone', [asha])).toBe('Former friend');
  });
});
