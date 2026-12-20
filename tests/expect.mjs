// The few vitest matchers the tests use, on node:assert, so the plugin needs no dependencies.
import assert from "node:assert/strict";

export function expect(actual) {
  const m = {
    toBe: (v) => assert.equal(actual, v),
    toEqual: (v) => assert.deepEqual(actual, v),
    toContain: (v) => assert.ok(actual.includes(v), `expected ${JSON.stringify(actual)} to contain ${JSON.stringify(v)}`),
  };
  m.not = { toContain: (v) => assert.ok(!actual.includes(v), `expected ${JSON.stringify(actual)} not to contain ${JSON.stringify(v)}`) };
  return m;
}
