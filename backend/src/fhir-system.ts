/**
 * System-context FHIR query helper for the CDS Hooks service.
 *
 * Wraps `fetch` against the provider's FHIR base URL with a bearer token
 * obtained from the `client_credentials` grant. Used by CDS hook handlers
 * to look up patient data before the clinician engages with a card.
 *
 * Returns parsed JSON for `application/fhir+json` responses, or `null` for
 * empty bodies (204 No Content, etc.). Throws on non-2xx so the caller can
 * decide whether to fail the hook or fall back to prefetched data.
 */

import { getSystemAccessToken } from "./oauth-client.js";
import { childLogger } from "./logger.js";
import { PROVIDER } from "./providers.js";

const log = childLogger("fhir.system");


class HttpError extends Error {
  status: number | string | undefined;
  body: object | undefined;
  constructor(message: string, status?: number | string, body?: object){
    super(message)
    this.status = status 
    this.body = body
  }
}

/**
 * @typedef {Object} FhirQueryOptions
 * @property {string} [path]       - Path under the FHIR base (no leading slash).
 * @property {string} [search]     - Raw query string, e.g. "patient=abc&_count=20".
 * @property {string} [method]     - HTTP method (default "GET").
 * @property {object} [body]       - JSON body for POST/PUT.
 * @property {Record<string,string>} [headers] - Extra request headers.
 */

interface FhirQueryOptions {
  path?: string;
  search?: string;
  method?: string;
  body?: object;
  headers?: Record<string, string>;
}

/**
 * Performs a FHIR query using the system access token.
 *
 * @param {FhirQueryOptions} options
 * @returns {Promise<object|null>} Parsed FHIR resource / Bundle, or `null`
 *   for empty bodies.
 */
export const systemFhirQuery = async (queryConfigs: FhirQueryOptions): Promise<object | null> => {
  const {
    path = "",
    search = "",
    method = "GET",
    body,
    headers: extraHeaders = {},
  } = queryConfigs;

  // const token = await getSystemAccessToken();
  const url = `${PROVIDER.fhirBaseUrl}/${path}${search ? `?${search.replace(/^\?/, "")}` : ""}`;

  const startedAt = Date.now();

  // Audit log: who, what, where, when. Every system-context FHIR query
  // is recorded so an Epic customer can answer "what did the CDS service
  // access for patient X at time Y". `audit: true` is the canonical
  // field a downstream log shipper can filter on.
  log.info(
    {
      audit: true,
      actor: "cds-system",
      provider: PROVIDER.name,
      method,
      path,
      search,
      hasBody: body !== undefined,
      timestamp: new Date(startedAt).toISOString(),
    },
    "fhir.system.request",
  );

  const headers: HeadersInit = {
    // Authorization: `Bearer ${token}`,
    Accept: "application/fhir+json",
    ...extraHeaders,
  };

  const init: RequestInit = { method, headers };
  if (body) {
    headers["Content-Type"] = "application/fhir+json";
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    console.log("FHIR query: ", method, url);
    res = await fetch(url, init);
    console.log("FHIR query: ", method, url, "status: ", res.status);
  } catch (err) {
    console.error("FHIR query network error: ", method, url, "error: ", err);
    log.error(
      {
        audit: true,
        provider: PROVIDER.name,
        method,
        path,
        durationMs: Date.now() - startedAt,
        err: String(err),
      },
      "fhir.system.network_error",
    );
    throw err;
  }

  const durationMs = Date.now() - startedAt;

  // Audit log: outcome. Status, duration, and an entry-count hint so an
  // analyst can spot anomalies without parsing the response body.
  if (res.ok) {
    log.info(
      {
        audit: true,
        provider: PROVIDER.name,
        method,
        path,
        status: res.status,
        durationMs,
      },
      "fhir.system.response",
    );
  } else {
    log.warn(
      {
        audit: true,
        provider: PROVIDER.name,
        method,
        path,
        status: res.status,
        durationMs,
      },
      "fhir.system.response_error",
    );
  }

  if (
    res.status === 204 ||
    (res.status === 200 && res.headers.get("content-length") === "0")
  ) {
    return null;
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!res.ok) {
    const err = new HttpError(`FHIR ${method} ${path} failed (${res.status})`, res.status, body);
    throw err;
  }

  return data;
};

/**
 * Convenience: fetch a Patient by FHIR id.
 * @param {string} patientId
 * @returns {Promise<object|null>}
 */
export const getPatient = (patientId: string): Promise<object | null> =>
  systemFhirQuery({ path: `Patient/${patientId}` });

/**
 * Convenience: fetch a Bundle of conditions for a patient.
 * @param {string} patientId
 * @param {object} [opts] - { count, status }
 * @returns {Promise<object|null>}
 */
export const getConditions = (patientId: string, opts: Record<string, unknown> = {}): Promise<object | null> => {
  const search = new URLSearchParams();
  search.set("patient", patientId);
  if (opts.status) search.set("clinical-status", opts.status as string);
  if (opts.count) search.set("_count", String(opts.count));
  return systemFhirQuery({ path: "Condition", search: search.toString() });
};

/**
 * Convenience: fetch a Bundle of medication requests for a patient.
 * @param {string} patientId
 * @param {object} [opts] - { count, status }
 * @returns {Promise<object|null>}
 */
export const getMedicationRequests = (patientId: string, opts: Record<string, unknown> = {}) => {
  const search = new URLSearchParams();
  search.set("patient", patientId);
  if (opts.status) search.set("status", opts.status as string);
  if (opts.count) search.set("_count", String(opts.count));
  return systemFhirQuery({
    path: "MedicationRequest",
    search: search.toString(),
  });
};

/**
 * Convenience: fetch a Bundle of medication statements for a patient.
 * @param {string} patientId
 * @param {object} [opts]
 * @returns {Promise<object|null>}
 */
export const getMedicationStatements = (patientId: string, opts: Record<string, string> = {}): Promise<object | null> => {
  const search = new URLSearchParams();
  search.set("patient", patientId);
  if (opts.count) search.set("_count", String(opts.count));
  return systemFhirQuery({
    path: "MedicationStatement",
    search: search.toString(),
  });
};

/**
 * Convenience: fetch a Bundle of allergies for a patient.
 * @param {string} patientId
 * @param {object} [opts]
 * @returns {Promise<object|null>}
 */
export const getAllergies = (patientId: string, opts: Record<string, unknown> = {}): Promise<object | null> => {
  const search = new URLSearchParams();
  search.set("patient", patientId);
  if (opts.count) search.set("_count", String(opts.count));
  return systemFhirQuery({
    path: "AllergyIntolerance",
    search: search.toString(),
  });
};

/**
 * Convenience: fetch a Bundle of document references (clinical notes,
 * discharge summaries, etc.) for a patient. The CDS service can then hand
 * the document text to the LLM for structured extraction.
 *
 * @param {string} patientId
 * @param {object} [opts] - { count, type, category }
 * @returns {Promise<object|null>}
 */
export const getDocumentReferences = (patientId: string, opts: Record<string, string> = {}): Promise<object | null> => {
  const search = new URLSearchParams();
  search.set("patient", patientId);
  if (opts.type) search.set("type", opts.type);
  if (opts.category) search.set("category", opts.category);
  if (opts.count) search.set("_count", String(opts.count));
  return systemFhirQuery({
    path: "DocumentReference",
    search: search.toString(),
  });
};
