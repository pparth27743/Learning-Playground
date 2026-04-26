function isLoopbackHostname(hostname) {
  const normalized = String(hostname || "").replace(/^\[|\]$/g, "");
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1";
}

function isExtraAllowlistedTargetHostname(hostname) {
  const allow = process.env.ALLOWED_WEBHOOK_TARGET_HOSTS;
  if (!allow) {
    return false;
  }
  const trimmed = allow.trim();
  if (trimmed === "*") {
    return true;
  }
  return trimmed.split(/,\s*/).some(
    (h) => h && (hostname === h || hostname.endsWith(`.${h}`))
  );
}

function isSafeDemoUrl(value) {
  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return false;
    }
    if (isLoopbackHostname(parsed.hostname)) {
      return true;
    }
    return isExtraAllowlistedTargetHostname(parsed.hostname);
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
  isExtraAllowlistedTargetHostname,
  isSafeDemoUrl,
  validateTimestampWindow
};
