import { test } from "node:test";
import assert from "node:assert/strict";
import { CODE_LENGTH, cleanLabel, isUuid, makeInviteCode, memberLabel, normaliseCode } from "../split-shares.ts";

test("made codes have the right length and only unambiguous characters", () => {
  for (let i = 0; i < 200; i++) {
    const code = makeInviteCode();
    assert.equal(code.length, CODE_LENGTH);
    assert.match(code, /^[A-HJ-NP-Z2-9]+$/);
  }
});

test("typed codes are matched without case or spaces, and bad ones are refused", () => {
  const code = makeInviteCode();
  const typed = code.toLowerCase().split("").join(" ");
  assert.equal(normaliseCode(typed), code);
  assert.equal(normaliseCode("ABC"), null);
  assert.equal(normaliseCode("ABCD0OIL"), null);
  assert.equal(normaliseCode(42), null);
});

test("labels are tidied and capped", () => {
  assert.equal(cleanLabel("  Goa   trip "), "Goa trip");
  assert.equal(cleanLabel("   "), null);
  assert.equal(cleanLabel(null), null);
  assert.equal(cleanLabel("x".repeat(100))?.length, 40);
});

test("ids must be uuids", () => {
  assert.equal(isUuid("3f2504e0-4f89-41d3-9a0c-0305e82c3301"), true);
  assert.equal(isUuid("not-an-id"), false);
});

test("the owner is named by their label, and a friend by their name, or Removed friend", () => {
  const friends = new Map([["f-1", "Ravi"]]);
  assert.equal(memberLabel("me", "Priya", friends), "Priya");
  assert.equal(memberLabel("f-1", "Priya", friends), "Ravi");
  assert.equal(memberLabel("gone", "Priya", friends), "Removed friend");
});
