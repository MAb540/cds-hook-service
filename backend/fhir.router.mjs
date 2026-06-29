import { getCookie } from "hono/cookie";
import { OPENEMR_FHIR_BASE_URL } from "./constants.mjs";


/**
 * Generic catch-all FHIR proxy that forwards any request under `/apis/fhir/*`
 * to OpenEMR's FHIR API at `/apis/default/fhir/*`.
 *
 * The incoming path is stripped of its `/apis/fhir/` prefix and re-mounted
 * under OpenEMR's base, with the original query string preserved verbatim so
 * FHIR search parameters (`patient=`, `_count=`, `_id=`, etc.) survive the
 * hop. The request method and body are forwarded as-is — bodies are only
 * read for state-changing methods (`POST`, `PUT`, `PATCH`) so that `GET`
 * and `DELETE` don't trigger an unnecessary stream consumption.
 *
 * The patient's `access_token` is attached as a `Bearer` credential, so all
 * proxied requests execute in the authenticated patient's context and are
 * authorized against the OAuth2 scopes granted during sign-in.
 *
 * The upstream response is streamed back to the caller as raw text with the
 * `Content-Type: application/fhir+json` header set explicitly — this avoids
 * any body-parsing surprises (binary `Bundle` attachments, NDJSON exports,
 * empty `OperationOutcome`s, etc.) and preserves OpenEMR's HTTP status code.
 *
 * @param {import("hono").Context} c - Hono request context for any `/apis/fhir/*` route.
 * @returns {Promise<Response>} The upstream FHIR response body, with `application/fhir+json` content type and OpenEMR's status code.
 */
export const fhirProxy = async (c) => {
  const fullPath = c.req.path;
  const fhirPath = fullPath.split("/apis/fhir/")[1] || "";

  const incomingUrl = new URL(c.req.url);
  const queryString = incomingUrl.search; // e.g., "?patient=Patient/123&_count=10"
  const targetUrl = `${OPENEMR_FHIR_BASE_URL}/${fhirPath}${queryString}`;

  console.log("----------------------------------------");
  console.log("Incoming Path:", fullPath);
  console.log("Extracted FHIR Suffix:", fhirPath);
  console.log("Target Destination URL:", targetUrl);
  console.log("----------------------------------------");

  const method = c.req.method;
  const body = ["POST", "PUT", "PATCH"].includes(method)
    ? await c.req.text()
    : undefined;

  const accessToken = getCookie(c, "access_token");

  const openemrResponse = await fetch(targetUrl, {
    method: method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: body,
  });

  const responseData = await openemrResponse.text();
  return c.text(responseData, openemrResponse.status, {
    "Content-Type": "application/fhir+json",
  });
};
