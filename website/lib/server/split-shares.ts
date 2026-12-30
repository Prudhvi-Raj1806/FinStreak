import { randomInt } from "node:crypto";

/** Letters and digits without the easy-to-confuse 0, O, 1 and I. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 8;
export const MAX_LABEL = 40;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A random share code friends type to join. */
export function makeInviteCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** Codes are typed by hand, so letters are matched without case and spaces are ignored. */
export function normaliseCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.replace(/\s+/g, "").toUpperCase();
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c)) ? code : null;
}

/** The name the owner shows friends: trimmed, and short enough to read on a phone. */
export function cleanLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL).trim();
  return label.length > 0 ? label : null;
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/**
 * The name for one member key in a group: 'me' is the owner, and any other key is
 * one of the owner's friends. A friend who was removed shows as "Removed friend".
 */
export function memberLabel(key: string, ownerLabel: string, friendNames: ReadonlyMap<string, string>): string {
  if (key === "me") return ownerLabel;
  return friendNames.get(key) ?? "Removed friend";
}
