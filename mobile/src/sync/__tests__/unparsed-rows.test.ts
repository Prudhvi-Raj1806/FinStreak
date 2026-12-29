import { unparsedFromRow, unparsedToRow } from '../entities';

describe('unparsed message rows', () => {
  it('keeps the text and the time it was read', () => {
    const at = new Date('2027-01-05T09:30:00.000Z');
    const row = unparsedToRow({ id: 'a1', body: 'Rs 500 debited', receivedAt: at });
    expect(row.body).toBe('Rs 500 debited');
    expect(unparsedFromRow(row)).toEqual({ id: 'a1', body: 'Rs 500 debited', receivedAt: at });
  });

  it('handles a text with no time', () => {
    const row = unparsedToRow({ id: 'a2', body: 'x', receivedAt: null });
    expect(unparsedFromRow(row).receivedAt).toBeNull();
  });
});
