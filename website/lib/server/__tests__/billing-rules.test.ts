import { test } from "node:test";
import assert from "node:assert/strict";
import { isFreshAttempt, isValidIdempotencyKey, shouldRevokeOnRefund } from "../billing-rules.ts";

test("purchase keys must be 8 to 64 safe characters", () => {
  assert.equal(isValidIdempotencyKey("abcd1234"), true);
  assert.equal(isValidIdempotencyKey("a-b_c-d-e"), true);
  assert.equal(isValidIdempotencyKey("short"), false);
  assert.equal(isValidIdempotencyKey("has space here"), false);
  assert.equal(isValidIdempotencyKey("x".repeat(65)), false);
  assert.equal(isValidIdempotencyKey(undefined), false);
  assert.equal(isValidIdempotencyKey(12345678), false);
});

test("an attempt is fresh for the window, then expires", () => {
  assert.equal(isFreshAttempt(0, 599_999, 600_000), true);
  assert.equal(isFreshAttempt(0, 600_000, 600_000), false);
});

test("a refund revokes only the payment that grants premium", () => {
  assert.equal(shouldRevokeOnRefund("pay_new", "pay_new"), true);
  assert.equal(shouldRevokeOnRefund("pay_new", "pay_old"), false);
  assert.equal(shouldRevokeOnRefund(undefined, "pay_old"), false);
});
