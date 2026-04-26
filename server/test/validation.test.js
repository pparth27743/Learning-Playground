const test = require("node:test");
const assert = require("node:assert/strict");

const {
  isLoopbackHostname,
  isSafeDemoUrl,
  validateTimestampWindow
} = require("../lib/validation");

test("isLoopbackHostname accepts loopback hosts only", () => {
  assert.equal(isLoopbackHostname("localhost"), true);
  assert.equal(isLoopbackHostname("127.0.0.1"), true);
  assert.equal(isLoopbackHostname("::1"), true);
  assert.equal(isLoopbackHostname("example.com"), false);
});

test("isSafeDemoUrl accepts loopback http(s) URLs only", () => {
  assert.equal(isSafeDemoUrl("http://localhost:3000/api"), true);
  assert.equal(isSafeDemoUrl("https://127.0.0.1/demo"), true);
  assert.equal(isSafeDemoUrl("https://example.com"), false);
  assert.equal(isSafeDemoUrl("ftp://localhost/file"), false);
  assert.equal(isSafeDemoUrl("not-a-url"), false);
});

test("validateTimestampWindow rejects malformed and out-of-window timestamps", () => {
  const now = Date.now();

  assert.equal(validateTimestampWindow("abc", now), "invalid_timestamp");
  assert.equal(validateTimestampWindow(String(now - 10 * 60 * 1000), now), "timestamp_out_of_window");
  assert.equal(validateTimestampWindow(String(now + 10 * 60 * 1000), now), "timestamp_out_of_window");
  assert.equal(validateTimestampWindow(String(now), now), null);
});
