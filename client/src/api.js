export async function apiGet(path) {
  const response = await fetch(path);
  return parseJsonResponse(response);
}

export async function apiPost(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
  return parseJsonResponse(response);
}

export async function apiDelete(path) {
  const response = await fetch(path, { method: "DELETE" });
  return parseJsonResponse(response);
}

async function parseJsonResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return { ok: false, error: "non_json_response", status: response.status };
  }
  return response.json();
}

export function formatJson(value) {
  return JSON.stringify(value, null, 2);
}

/**
 * Base URL in the **browser** (Vite in dev, same origin in production when the app is served with the API).
 */
export function publicAppOrigin() {
  if (typeof window === "undefined") {
    return "http://localhost:5173";
  }
  return window.location.origin;
}

/**
 * Base URL of the HTTP API. In Vite dev the API is on :3000; in production the SPA and API are usually the same origin.
 */
export function apiBaseOrigin() {
  if (typeof window === "undefined") {
    return "http://localhost:3000";
  }
  if (import.meta.env.DEV) {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
  return window.location.origin;
}

export function realtimeBaseUrl() {
  return apiBaseOrigin();
}
