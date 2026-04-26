const test = require("node:test");
const assert = require("node:assert/strict");

const {
  pushBounded,
  addSetBounded,
  setObjectBounded,
  sweepExpiredObject
} = require("../lib/retention");

test("pushBounded trims oldest items", () => {
  const list = [];
  pushBounded(list, 1, 3);
  pushBounded(list, 2, 3);
  pushBounded(list, 3, 3);
  pushBounded(list, 4, 3);

  assert.deepEqual(list, [2, 3, 4]);
});

test("addSetBounded trims oldest inserted values", () => {
  const values = new Set();
  addSetBounded(values, "a", 2);
  addSetBounded(values, "b", 2);
  addSetBounded(values, "c", 2);

  assert.deepEqual(Array.from(values), ["b", "c"]);
});

test("setObjectBounded trims oldest keys", () => {
  const target = {};
  setObjectBounded(target, "k1", 1, 2);
  setObjectBounded(target, "k2", 2, 2);
  setObjectBounded(target, "k3", 3, 2);

  assert.deepEqual(Object.keys(target), ["k2", "k3"]);
  assert.equal(target.k3, 3);
});

test("sweepExpiredObject removes only expired entries", () => {
  const target = {
    active: { expiresAt: Date.now() + 1000 },
    expired: { expiresAt: Date.now() - 1000 }
  };

  sweepExpiredObject(target, (entry) => entry.expiresAt < Date.now());

  assert.deepEqual(Object.keys(target), ["active"]);
});
