/**
 * FDA openFDA API client.
 *
 * openFDA exposes REST endpoints over:
 *   - Drug labels (https://api.fda.gov/drug/label.json)
 *   - Drug adverse events (https://api.fda.gov/drug/event.json)
 *   - Drug recalls (https://api.fda.gov/drug/enforcement.json)
 *   - Drug NDAs (https://api.fda.gov/drug/drugsfda.json)
 *
 * Free, no auth required for low-volume use. Higher volumes need an API key
 * passed as the `api_key` query param (set `FDA_API_KEY` in .env).
 *
 * Reference: https://open.fda.gov/apis/
 */

const BASE = "https://api.fda.gov";

/**
 * @typedef {Object} FdaLabel
 * @property {string} id
 * @property {string} set_id
 * @property {string[]} [brand_name]
 * @property {string[]} [generic_name]
 * @property {string[]} [warnings]
 * @property {string[]} [boxed_warning]
 * @property {string[]} [contraindications]
 * @property {string[]} [drug_interactions]
 * @property {string[]} [adverse_reactions]
 * @property {string[]} [indications_and_usage]
 */

/**
 * Fetches drug label information by drug name. Returns up to `limit`
 * matching labels with the most clinically relevant fields.
 *
 * @param {string} drugName - Generic or brand name (e.g. "warfarin").
 * @param {object} [opts] - { limit }
 * @returns {Promise<FdaLabel[]>}
 */
export const searchDrugLabels = async (drugName, { limit = 5 } = {}) => {
  // Build the search expression as a raw string and let URLSearchParams
  // handle the percent-encoding. Pre-encoding and then passing through
  // URLSearchParams double-encodes the search, which causes FDA's fuzzy
  // search to fall back to "any label" and return unrelated drugs.
  const search = `openfda.generic_name:"${drugName}" OR openfda.brand_name:"${drugName}"`;
  const params = new URLSearchParams({ search, limit: String(limit) });
  if (process.env.FDA_API_KEY) params.set("api_key", process.env.FDA_API_KEY);

  const url = `${BASE}/drug/label.json?${params}`;
  const res = await fetch(url);

  if (res.status === 404) {
    // openFDA returns 404 when no results match.
    return [];
  }

  if (!res.ok) {
    throw new Error(`openFDA label search failed (${res.status})`);
  }

  const data = await res.json();
  return (data.results || []).map((r) => ({
    id: r.id,
    set_id: r.set_id,
    brand_name: r.openfda?.brand_name,
    generic_name: r.openfda?.generic_name,
    warnings: r.warnings,
    boxed_warning: r.boxed_warning,
    contraindications: r.contraindications,
    drug_interactions: r.drug_interactions,
    adverse_reactions: r.adverse_reactions,
    indications_and_usage: r.indications_and_usage,
  }));
};

/**
 * Fetches recent adverse events for a drug. Useful for surfacing "this
 * patient is on a drug with a high recent adverse-event rate" cards.
 *
 * @param {string} drugName
 * @param {object} [opts] - { limit }
 * @returns {Promise<object[]>}
 */
export const searchAdverseEvents = async (drugName, { limit = 10 } = {}) => {
  const search = `patient.drug.medicinalproduct:"${drugName}"`;
  const params = new URLSearchParams({ search, limit: String(limit) });
  if (process.env.FDA_API_KEY) params.set("api_key", process.env.FDA_API_KEY);

  const url = `${BASE}/drug/event.json?${params}`;
  const res = await fetch(url);

  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`openFDA adverse-event search failed (${res.status})`);

  const data = await res.json();
  return data.results || [];
};

/**
 * Fetches recent drug recalls by drug name. Used for "this drug has an
 * active recall" cards.
 *
 * @param {string} drugName
 * @param {object} [opts] - { limit }
 * @returns {Promise<object[]>}
 */
export const searchRecalls = async (drugName, { limit = 10 } = {}) => {
  const search = `product_description:"${drugName}"`;
  const params = new URLSearchParams({ search, limit: String(limit) });
  if (process.env.FDA_API_KEY) params.set("api_key", process.env.FDA_API_KEY);

  const url = `${BASE}/drug/enforcement.json?${params}`;
  const res = await fetch(url);

  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`openFDA recall search failed (${res.status})`);

  const data = await res.json();
  return data.results || [];
};
