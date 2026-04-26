const test = require("node:test");
const assert = require("node:assert/strict");

const { computeSignature, verifySignature } = require("../lib/webhook");

test("webhook signatures bind timestamp and raw body", () => {
  const body = JSON.stringify({ eventId: "evt_1", payload: { ok: true } });
  const secret = "supersecret";
  const timestamp = "1710000000000";

  const signature = computeSignature(body, secret, timestamp);

  assert.equal(verifySignature(body, secret, signature, timestamp), true);
  assert.equal(verifySignature(body, secret, signature, "1710000000001"), false);
  assert.equal(verifySignature(JSON.stringify({ eventId: "evt_1" }), secret, signature, timestamp), false);
});

test("webhook signature verification rejects missing or malformed signatures", () => {
  const body = "{}";
  const secret = "supersecret";
  const timestamp = "1710000000000";

  assert.equal(verifySignature(body, secret, "", timestamp), false);
  assert.equal(verifySignature(body, secret, "sha256=bad", timestamp), false);
});
