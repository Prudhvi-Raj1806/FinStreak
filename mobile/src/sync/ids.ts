/**
 * Random UUID v4 for rows created on the device. The server's primary keys are
 * uuid columns, so ids must be UUIDs before a row can be pushed.
 *
 * Uses Math.random, which is not cryptographically strong. Switch to a secure
 * source (expo-crypto) before relying on ids that must never collide.
 */
export function newUuid(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      out += '-';
    } else if (i === 14) {
      out += '4';
    } else if (i === 19) {
      out += hex[8 + ((Math.random() * 4) | 0)];
    } else {
      out += hex[(Math.random() * 16) | 0];
    }
  }
  return out;
}

function fnv1a(text: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * A UUID that is the same on every device for the same key. Used where two
 * devices can create the same record independently (such as a savings sweep),
 * so the server keeps one copy. Not cryptographic.
 */
export function idFromKey(key: string): string {
  const hex = [0, 1, 2, 3]
    .map((i) => fnv1a(key, (0x811c9dc5 ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0).toString(16).padStart(8, '0'))
    .join('');
  const chars = hex.split('');
  chars[12] = '4';
  chars[16] = (((parseInt(chars[16], 16) & 0x3) | 0x8)).toString(16);
  const v = chars.join('');
  return `${v.slice(0, 8)}-${v.slice(8, 12)}-${v.slice(12, 16)}-${v.slice(16, 20)}-${v.slice(20, 32)}`;
}
