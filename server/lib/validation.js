function isLoopbackHostname(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function isSafeDemoUrl(value) {
  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return false;
    }
    return isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function validateTimestampWindow(timestamp, nowMs = Date.now(), maxSkewMs = 5 * 60 * 1000) {
  const parsed = Number(timestamp);
  if (!Number.isFinite(parsed)) {
    return "invalid_timestamp";
  }
  if (Math.abs(nowMs - parsed) > maxSkewMs) {
    return "timestamp_out_of_window";
  }
  return null;
}

module.exports = {
  isLoopbackHostname,
  isSafeDemoUrl,
  validateTimestampWindow
};
