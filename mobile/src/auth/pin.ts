/** A PIN is exactly four digits. */
export const PIN_LENGTH = 4;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

/** What is stored: a random salt and the hash of salt and PIN. The PIN itself is never stored. */
export interface PinRecord {
  salt: string;
  hash: string;
}

/** Hashes text to hex. On the device this is SHA-256 from expo-crypto. */
export type Digest = (text: string) => Promise<string>;

export async function hashPin(pin: string, salt: string, digest: Digest): Promise<string> {
  return digest(`finstreak-pin:${salt}:${pin}`);
}

export async function makePinRecord(pin: string, digest: Digest, salt: string): Promise<PinRecord> {
  return { salt, hash: await hashPin(pin, salt, digest) };
}

export async function pinMatches(record: PinRecord, pin: string, digest: Digest): Promise<boolean> {
  return (await hashPin(pin, record.salt, digest)) === record.hash;
}
