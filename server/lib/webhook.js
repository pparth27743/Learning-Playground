const crypto = require("crypto");

function computeSignature(rawBody, secret, timestamp) {
  const hmac = crypto.createHmac("sha256", secret);
  const payload = timestamp ? `${timestamp}.${rawBody}` : rawBody;
  hmac.update(payload);
  return `sha256=${hmac.digest("hex")}`;
}

function safeCompare(a, b) {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  if (aBuffer.length !== bBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuffer, bBuffer);
}

function verifySignature(rawBody, secret, signature, timestamp) {
  if (!signature) {
    return false;
  }
  const expected = computeSignature(rawBody, secret, timestamp);
  return safeCompare(expected, signature);
}

async function sendWebhook({ url, body, secret, eventId, eventType, timeoutMs, simulateOldTimestamp = false }) {
  const timestamp = simulateOldTimestamp ? Date.now() - 10 * 60 * 1000 : Date.now(); // 10 mins ago if simulated
  const signature = computeSignature(body, secret, timestamp);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": signature,
        "x-webhook-timestamp": timestamp.toString(),
        "x-event-id": eventId,
        "x-event-type": eventType
      },
      body,
      signal: controller.signal
    });

    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      durationMs: Date.now() - startedAt,
      responseText: text.slice(0, 500)
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      statusText: "",
      durationMs: Date.now() - startedAt,
      error: error.name === "AbortError" ? "timeout" : error.message
    };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  computeSignature,
  verifySignature,
  sendWebhook
};
