/**
 * Backend OAuth 2.0 client using `private_key_jwt` client authentication.
 *
 * Per Epic's Backend OAuth 2.0 spec, the token request body must include:
 *   - `grant_type=client_credentials`
 *   - `client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer`
 *   - `client_assertion=<signed JWT>`
 *
 * The JWT payload (per Epic's JWT troubleshooting doc):
 *   - `iss` = `client_id`            (same as `sub`)
 *   - `sub` = `client_id`
 *   - `aud` = the token endpoint URL
 *   - `jti` = unique, ≤ 151 chars
 *   - `exp` = now + 5 min (max)
 *   - `nbf` = now (cannot be in the future)
 *   - `iat` = now
 *
 * The JWT header must include `alg`, `kid`, and `jku`.
 *
 * The token is cached in-memory until ~60s before expiry, then refreshed.
 */

import { createSign, randomUUID } from "node:crypto";
import { PROVIDER } from "./providers.js";
import { getPrivateKey, getKid, getJku } from "./keystore.js";

let cached : { token: string, expiresAt: number } | null = null; // { token, expiresAt }

/**
 * Signs the client-assertion JWT for the token request.
 *
 * @returns {string} The signed JWT.
 */
const signClientAssertion = (): string => {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 300; // 5 minutes — Epic's max window
  const aud = PROVIDER.tokenUrl;

  const payload = {
    iss: PROVIDER.systemClient.clientId,
    sub: PROVIDER.systemClient.clientId,
    aud,
    jti: randomUUID(),
    exp,
    nbf: now,
    iat: now,
  };

  const header = {
    alg: "ES256",
    typ: "JWT",
    kid: getKid(),
    jku: getJku(),
  };

  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

  const signingInput = `${encode(header)}.${encode(payload)}`;
  const signer = createSign("SHA256");
  signer.update(signingInput);
  signer.end();

  const signature = signer
    .sign(getPrivateKey())
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${signingInput}.${signature}`;
};

/**
 * Returns a valid system access token, refreshing if expired.
 *
 * @returns {Promise<string>}
 * @throws If the provider does not support client_credentials, or the
 *   token request fails.
 */
export const getSystemAccessToken = async (): Promise<string> => {
  if (!PROVIDER.systemClient) {
    throw new Error(
      `Provider "${PROVIDER.name}" does not support client_credentials. ` +
      `Cannot obtain a system access token.`,
    );
  }

  const now = Date.now();
  if (cached && cached.expiresAt > now + 60_000) {
    return cached.token;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    scope: PROVIDER.systemClient.scope,
    client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
    client_assertion: signClientAssertion(),
  });

  // Per Epic's docs, backend apps do NOT send client_id/client_secret in
  // the body when using private_key_jwt. Only the assertion identifies us.
  // Dev bypass: skip the real token request and return a stub. Lets us
  // exercise the system-context FHIR plumbing locally without a live Epic.
  if (process.env.PRIVATE_KEY_JWT_BYPASS === "true") {
    cached = { token: "dev-bypass-token", expiresAt: now + 3600 * 1000 };
    console.warn(
      "[oauth-client] PRIVATE_KEY_JWT_BYPASS=true — returning stub token, " +
      "FHIR system queries will fail against a real provider.",
    );
    return cached.token;
  }

  const res = await fetch(PROVIDER.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Backend OAuth token request failed (${res.status}): ${errText}`,
    );
  }

  const data = await res.json();
  cached = {
    token: data.access_token,
    expiresAt: now + (data.expires_in || 3600) * 1000,
  };

  return cached.token;
};
