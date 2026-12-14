import { isValidPin, makePinRecord, pinMatches, type Digest } from '../pin';

// A stand-in digest that is deterministic and different for different inputs.
const digest: Digest = async (text) => {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h.toString(16);
};

describe('PIN', () => {
  it('accepts exactly four digits', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('0000')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin('')).toBe(false);
  });

  it('matches only the PIN that was set', async () => {
    const record = await makePinRecord('1806', digest, 'salt-1');
    expect(await pinMatches(record, '1806', digest)).toBe(true);
    expect(await pinMatches(record, '1807', digest)).toBe(false);
  });

  it('does not store the PIN itself', async () => {
    const record = await makePinRecord('4321', digest, 'salt-2');
    expect(JSON.stringify(record)).not.toContain('4321');
  });

  it('gives a different hash for a different salt', async () => {
    const a = await makePinRecord('1111', digest, 'salt-a');
    const b = await makePinRecord('1111', digest, 'salt-b');
    expect(a.hash).not.toBe(b.hash);
  });
});
