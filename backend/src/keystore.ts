/**
 * Persistent key store for the backend OAuth client's `private_key_jwt` assertion.
 *
 * On first import, generates an ECDSA P-256 key pair (Epic's preferred
 * algorithm for new backend apps), persists the private key to
 * `.keys/private_key.pem` (mode 0600) and the public key as a JWK at
 * `.keys/public_key.json`. The same key is reused across restarts so
 * Epic's JWK cache stays valid.
 *
 * Epic's backend OAuth requires (per their docs):
 *   - `alg: ES256` (preferred) / `RS256`/`RS384`/`RS512`
 *   - Private key never leaves the backend
 *   - Public key either uploaded as a static X.509 cert or hosted at a
 *     JWK Set URL (JKU) — JKU is required for new apps starting May 2026
 *
 * We default to EC P-256 because it's shorter, faster, and the algorithm
 * Epic recommends for new key sets.
 */

import { generateKeyPairSync, createPrivateKey, createPublicKey, randomUUID } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const KEYS_DIR = resolve(here, ".keys");
const PRIV_PATH = resolve(KEYS_DIR, "private_key.pem");
const PUB_PATH = resolve(KEYS_DIR, "public_key.json");

const ALG = "ES256";
const KTY = "EC";
const CRV = "P-256";
const USE = "sig";

let cached : { kid: string, privateKey: KeyObject, publicJwk: object } | null = null;

/**
 * Ensures a key pair exists, loads it from disk if so, otherwise generates
 * a fresh P-256 key pair and persists it.
 *
 * @returns {{ kid: string, privateKey: CryptoKey, publicJwk: object }}
 */
const ensureKeys = () => {
  if (cached) return cached;

  if (existsSync(PRIV_PATH) && existsSync(PUB_PATH)) {
    const privatePem = readFileSync(PRIV_PATH, "utf8");
    const publicJwk = JSON.parse(readFileSync(PUB_PATH, "utf8"));
    const privateKey = createPrivateKey(privatePem);
    cached = { kid: publicJwk.kid, privateKey, publicJwk };
    return cached;
  }

  mkdirSync(KEYS_DIR, { recursive: true });

  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });

  const kid = randomUUID();

  // Build the JWK from the public key in SPKI PEM form. Node's
  // createPublicKey + keyObject.export({ format: "jwk" }) gives us the raw
  // x/y/alg fields we need.
  const pubKeyObj = createPublicKey(publicKey);
  const jwk = pubKeyObj.export({ format: "jwk" });

  const publicJwk = {
    kty: KTY,
    crv: CRV,
    use: USE,
    alg: ALG,
    kid,
    x: jwk.x,
    y: jwk.y,
  };

  writeFileSync(PRIV_PATH, privateKey, { mode: 0o600 });
  try { chmodSync(PRIV_PATH, 0o600); } catch { /* best-effort on Windows */ }
  writeFileSync(PUB_PATH, JSON.stringify(publicJwk, null, 2));

  cached = { kid, privateKey: createPrivateKey(privateKey), publicJwk };
  console.warn(
    `[keystore] Generated new ${ALG} key pair (kid=${kid}). ` +
    `Public key at ${PUB_PATH}. Host the contents of public_key.json at ` +
    `${process.env.PUBLIC_URL || "http://localhost:4000"}/.well-known/jwks.json ` +
    `and register that URL as your JKU on the Epic app.`,
  );
  return cached;
};

/**
 * Returns the JWK Set (the format Epic expects at your JKU).
 * @returns {{ keys: object[] }}
 */
export const getJwks = (): { keys: object[]; } => ({ keys: [ensureKeys().publicJwk] });

/**
 * Returns the kid currently in use. Useful for the JWT header.
 */
export const getKid = () => ensureKeys().kid;

/**
 * Returns the absolute filesystem path to the private key PEM. Exposed for
 * the signing helper; most callers should use `signClientAssertion()` instead.
 */
export const getPrivateKey = () => ensureKeys().privateKey;

/**
 * Returns the JKU URL that Epic needs to whitelist, derived from PUBLIC_URL.
 * Falls back to http://localhost:4000 in dev.
 */
export const getJku = () => {
  const base = process.env.PUBLIC_URL || "http://localhost:4000";
  return `${base.replace(/\/$/, "")}/.well-known/jwks.json`;
};
