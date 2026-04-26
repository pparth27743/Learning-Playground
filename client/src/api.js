export async function apiGet(path) {
  const response = await fetch(path);
  return response.json();
}

export async function apiPost(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
  return response.json();
}

export async function apiDelete(path) {
  const response = await fetch(path, { method: "DELETE" });
  return response.json();
}

export function formatJson(value) {
  return JSON.stringify(value, null, 2);
}

export function realtimeBaseUrl() {
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  return `${protocol}//${host}:3000`;
}
