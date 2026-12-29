import { groupFromRow, groupToRow } from '@/sync/entities';
import { ME } from '../split';
import { groupDetailsLabel } from '../splitBills';

describe('groupDetailsLabel', () => {
  it('shows the type and the dates when they are set', () => {
    expect(groupDetailsLabel({ groupType: 'Trip', startsOn: new Date(2027, 0, 5), endsOn: new Date(2027, 0, 9) })).toBe(
      'Trip · 5 Jan 2027 to 9 Jan 2027',
    );
  });

  it('shows only what is set, and nothing when neither is', () => {
    expect(groupDetailsLabel({ groupType: 'Home' })).toBe('Home');
    expect(groupDetailsLabel({})).toBe('');
  });
});

describe('group details on the server', () => {
  it('keeps the type and dates through a round trip', () => {
    const group = { id: 'g1', name: 'Goa', memberIds: [ME, 'f1'], groupType: 'Trip' as const, startsOn: new Date(2027, 0, 5), endsOn: new Date(2027, 0, 9) };
    const row = groupToRow(group);
    expect(row).toMatchObject({ group_type: 'Trip', starts_on: '2027-01-05', ends_on: '2027-01-09' });
    expect(groupFromRow(row)).toEqual(group);
  });

  it('leaves a group without details as it was, and ignores an unknown type', () => {
    const plain = { id: 'g2', name: 'Flat', memberIds: [ME] };
    expect(groupToRow(plain)).toMatchObject({ group_type: null, starts_on: null, ends_on: null });
    expect(groupFromRow(groupToRow(plain))).toEqual(plain);
    expect(groupFromRow({ id: 'g3', name: 'Old', member_ids: [ME], group_type: 'Sports' })).toEqual({ id: 'g3', name: 'Old', memberIds: [ME] });
  });
});
