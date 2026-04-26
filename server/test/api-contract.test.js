const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");

const { app } = require("../index");

function pkceChallenge(verifier) {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

async function withServer(fn) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function postJson(baseUrl, path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return { status: response.status, body: await response.json() };
}

test("config endpoint rejects disabling required signature validation", async () => {
  await withServer(async (baseUrl) => {
    const result = await postJson(baseUrl, "/api/config", { requireSignature: false });

    assert.equal(result.status, 400);
    assert.equal(result.body.ok, false);
    assert.equal(result.body.error, "cannot_disable_signature");
  });
});

test("SSE endpoint emits named stream.ready event", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/sse`);
    const reader = response.body.getReader();
    const { value } = await reader.read();
    await reader.cancel();

    const chunk = Buffer.from(value).toString("utf8");
    assert.match(chunk, /event: stream\.ready/);
    assert.match(chunk, /"transport":"sse"/);
  });
});

test("OAuth token exchange requires matching PKCE verifier", async () => {
  await withServer(async (baseUrl) => {
    const verifier = "oauth-demo-verifier";
    const authorize = await postJson(baseUrl, "/api/oauth/authorize", {
      client_id: "client_demo_123",
      redirect_uri: "http://localhost:5173/oauth",
      scope: "read:profile read:email",
      state: "state_1",
      code_challenge: pkceChallenge(verifier),
      code_challenge_method: "S256",
      user_approved: true
    });

    assert.equal(authorize.status, 200);
    assert.equal(authorize.body.state, "state_1");

    const wrongVerifier = await postJson(baseUrl, "/api/oauth/token", {
      grant_type: "authorization_code",
      code: authorize.body.code,
      client_id: "client_demo_123",
      redirect_uri: "http://localhost:5173/oauth",
      code_verifier: "wrong"
    });

    assert.equal(wrongVerifier.status, 400);
    assert.equal(wrongVerifier.body.error, "invalid_pkce_verifier");
  });
});

test("OIDC verifies ID token signature and enforces state", async () => {
  await withServer(async (baseUrl) => {
    const verifier = "oidc-demo-verifier";
    const authorize = await postJson(baseUrl, "/api/oidc/authorize", {
      client_id: "oidc_client_001",
      redirect_uri: "http://localhost:5173/oidc",
      scope: "openid email profile",
      nonce: "nonce_1",
      state: "state_2",
      code_challenge: pkceChallenge(verifier),
      code_challenge_method: "S256",
      user_approved: true
    });

    assert.equal(authorize.status, 200);
    assert.equal(authorize.body.state, "state_2");

    const token = await postJson(baseUrl, "/api/oidc/token", {
      grant_type: "authorization_code",
      code: authorize.body.code,
      client_id: "oidc_client_001",
      redirect_uri: "http://localhost:5173/oidc",
      code_verifier: verifier
    });

    assert.equal(token.status, 200);

    const verification = await postJson(baseUrl, "/api/oidc/verify-id-token", {
      id_token: token.body.id_token
    });

    assert.equal(verification.status, 200);
    assert.equal(verification.body.ok, true);
    assert.equal(verification.body.claims.nonce, "nonce_1");
  });
});

test("SAML AuthnRequest requires valid request configuration", async () => {
  await withServer(async (baseUrl) => {
    const missingConfig = await postJson(baseUrl, "/api/saml/sp/authn-request", {});
    const invalidUrl = await postJson(baseUrl, "/api/saml/sp/authn-request", {
      spEntityId: "https://sp.example.com/saml/metadata",
      acsUrl: "not-a-url",
      idpSsoUrl: "https://idp.corp.com/saml2/sso"
    });

    assert.equal(missingConfig.status, 400);
    assert.equal(missingConfig.body.error, "missing_saml_request_config");
    assert.equal(invalidUrl.status, 400);
    assert.equal(invalidUrl.body.error, "invalid_saml_url");
  });
});
