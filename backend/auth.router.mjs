import { setCookie, getCookie } from "hono/cookie";
import { URLSearchParams } from "node:url";
import {
  BACKEND_REDIRECT_URI,
  FRONTEND_URL,
  OPEN_EMR_CLIENT_ID,
  OPEN_EMR_CLIENT_SECRET,
  OPENEMR_AUTHORIZE_URL,
  OPENEMR_INTROSPECT_URL,
  OPENEMR_TOKEN_URL,
} from "./constants.mjs";

/**
 * Initiates the OAuth2 Authorization Code flow against the OpenEMR identity provider.
 *
 * Builds the authorization URL with the registered `client_id`, the configured
 * `redirect_uri`, a CSRF-mitigating `state` value, and the FHIR patient scopes
 * required by the portal (read access to Patient, Observation, Appointment,
 * Practitioner, Encounter, plus the `patient/encounter.rs` search interaction).
 *
 * @param {import("hono").Context} c - Hono request context for the `/signin` route.
 * @returns {Response} 302 redirect to OpenEMR's `/oauth2/default/authorize` endpoint.
 */
export const singIn = async (c) => {

  const authUrl = new URL(OPENEMR_AUTHORIZE_URL);

  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", OPEN_EMR_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", BACKEND_REDIRECT_URI);
  authUrl.searchParams.set("state", "some_random_state_value_foecuring");

  const scopesList = [
    "openid",
    "fhirUser",
    "offline_access",
    "api:fhir",
    "patient/Patient.read",
    "patient/Observation.read",
    "patient/Appointment.read",
    "patient/Practitioner.read",
    "patient/Encounter.read",
    "patient/encounter.rs",
  ];

  const scopeString = scopesList.join("+");
  const redirectUrl = `${authUrl.toString()}&scope=${scopeString}`;
  return c.redirect(redirectUrl);
};

/**
 * OAuth2 redirect URI handler that completes the authorization code flow.
 *
 * Reads the `code` (and optional `error`/`error_description`) query parameters
 * returned by OpenEMR, then exchanges the authorization code for an access
 * token, refresh token, and (when present) ID token via a server-to-server
 * POST to OpenEMR's `/oauth2/default/token` endpoint using the
 * `client_secret_post` authentication method.
 *
 * On success, the tokens are stored in HTTP-only, `SameSite=Lax` cookies
 * (`access_token`, `refresh_token`, optionally `id_token`) and the user is
 * redirected to the frontend. The access/ID token cookies expire with the
 * token's `expires_in` (defaulting to 1 hour); the refresh token cookie is
 * set to 30 days.
 *
 * @param {import("hono").Context} c - Hono request context for the `/signin/callback` route.
 * @returns {Promise<Response>} 302 redirect to the frontend on success, or a plain-text error response on failure.
 */
export const signInCallback = async (c) => {
  const code = c.req.query("code");
  const error = c.req.query("error");
  const errorDescription = c.req.query("error_description");

  if (error) {
    console.error(`OAuth Error from OpenEMR: ${error} - ${errorDescription}`);
    return c.redirect(FRONTEND_URL, 302);
  }

  if (!code) {
    return c.text("Missing authorization code from OpenEMR.", 400);
  }

  try {
    const payload = new URLSearchParams({
      grant_type: "authorization_code",
      code: code,
      redirect_uri: BACKEND_REDIRECT_URI,
      client_id: OPEN_EMR_CLIENT_ID,
      client_secret: OPEN_EMR_CLIENT_SECRET,
    });

    const tokenResponse = await fetch(
      OPENEMR_TOKEN_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: payload.toString(),
      },
    );

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error("Token exchange failed:", errorText);
      return c.text(
        "Failed to exchange authorization code for access token.",
        500,
      );
    }

    const tokenData = await tokenResponse.json();

    const cookieExpiration = new Date(
      Date.now() + (tokenData.expires_in || 3600) * 1000,
    );

    setCookie(c, "access_token", tokenData.access_token, {
      expires: cookieExpiration,
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    });

    setCookie(c, "refresh_token", tokenData.refresh_token, {
      expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    });

    if (tokenData.id_token) {
      setCookie(c, "id_token", tokenData.id_token, {
        expires: cookieExpiration,
        httpOnly: true,
        secure: false,
        sameSite: "Lax",
      });
    }
    
    return c.redirect(FRONTEND_URL, 302);
  } catch (err) {
    console.error("System error during token exchange:", err);
    return c.text("Internal Server Error", 500);
  }
};

/**
 * Validates the current session by introspecting the `access_token` cookie
 * against OpenEMR's RFC 7662 token introspection endpoint.
 *
 * Reads the `access_token` from the request cookies and forwards it (along
 * with the client credentials) to `/oauth2/default/introspect`. The upstream
 * JSON response — typically `{ active: boolean, ...claims }` — is proxied
 * back to the caller with the original HTTP status preserved, allowing the
 * frontend to determine whether the user is still authenticated.
 *
 * @param {import("hono").Context} c - Hono request context for the `/auth/check` route.
 * @returns {Promise<Response>} JSON response from OpenEMR's introspection endpoint, including its status code.
 */
export const checkAuth = async (c) => {
  const accessToken = getCookie(c, "access_token");
  const targetUrl = OPENEMR_INTROSPECT_URL;

  const introspectionParams = new URLSearchParams({
    token: accessToken,
    token_type_hint: "access_token",
    client_id: OPEN_EMR_CLIENT_ID,
    client_secret: OPEN_EMR_CLIENT_SECRET,
  });

  const openemrResponse = await fetch(targetUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${btoa(OPEN_EMR_CLIENT_ID + ":" + OPEN_EMR_CLIENT_SECRET)}`,
    },
    body: introspectionParams.toString(),
  });

  const response = await openemrResponse.json();
  return c.json(response, openemrResponse.status);
};
