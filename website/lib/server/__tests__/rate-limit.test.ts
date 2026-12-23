import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, decide } from "../rate-limit-core.ts";

test("allows up to the limit inside one window, then refuses", () => {
  let state = null;
  const results: boolean[] = [];
  for (let i = 0; i < 4; i++) {
    const d = decide(state, 1000, 3, 60_000);
    results.push(d.allowed);
    state = d.next;
  }
  assert.deepEqual(results, [true, true, true, false]);
});

test("a new window resets the count", () => {
  const first = decide(null, 0, 1, 1000);
  assert.equal(first.allowed, true);
  assert.equal(decide(first.next, 500, 1, 1000).allowed, false);
  assert.equal(decide(first.next, 1000, 1, 1000).allowed, true);
});

test("the client address is the last forwarded entry, not one the client set", () => {
  assert.equal(clientIp("9.9.9.9, 203.0.113.7"), "203.0.113.7");
  assert.equal(clientIp("203.0.113.7"), "203.0.113.7");
  assert.equal(clientIp(null), "unknown");
});
