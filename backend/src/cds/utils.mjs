/**
 * CDS Hooks service utilities.
 *
 * Pure functions for working with the FHIR R4 + openFDA shapes we
 * actually deal with. No I/O — easy to unit-test in isolation.
 */

// ---------------------------------------------------------------------------
// FHIR resource extraction
// ---------------------------------------------------------------------------

/**
 * Extracts medication display names from a flat array of FHIR
 * MedicationRequest / MedicationStatement resources (the shape the
 * CDS Hooks prefetch delivers; not a Bundle).
 */
export const extractMedNames = (meds) => {
  if (!Array.isArray(meds)) return [];
  return meds
    .map((m) => {
      if (!m) return null;
      const c = m.medicationCodeableConcept;
      return c?.text || c?.coding?.[0]?.display || null;
    })
    .filter(Boolean);
};

/**
 * Extracts condition display text from a flat array of FHIR Condition
 * resources. Returns a flat list of strings.
 */
export const extractConditionNames = (conditions) => {
  if (!Array.isArray(conditions)) return [];
  return conditions
    .map((c) => {
      if (!c) return null;
      const code = c.code;
      return code?.text || code?.coding?.[0]?.display || null;
    })
    .filter(Boolean);
};

/**
 * Extracts allergen display names from an AllergyIntolerance Bundle or
 * flat array of resources.
 */
export const extractAllergenNames = (allergies) => {
  if (!allergies) return [];
  // Prefetch may deliver a Bundle OR a flat array; normalize.
  const resources = Array.isArray(allergies)
    ? allergies
    : Array.isArray(allergies?.entry)
    ? allergies.entry.map((e) => e?.resource).filter(Boolean)
    : [];

  return resources
    .map((a) => {
      if (!a) return null;
      // AllergyIntolerance stores the allergen under `code` (R4) or
      // `substance` (older shapes). Try both.
      const candidate = a.substance || a.code;
      return candidate?.text || candidate?.coding?.[0]?.display || null;
    })
    .filter(Boolean);
};

/**
 * Pulls the draft drug display name from a CDS Hooks order-select
 * context. Tries `context.medicationCodeableConcept` first (set by some
 * EHRs), then walks `context.draftOrders.entry[]` looking for a
 * MedicationRequest or MedicationOrder with a display name.
 */
export const extractDraftDrug = (context) => {
  if (!context) return null;

  if (context.medicationCodeableConcept) {
    return (
      context.medicationCodeableConcept.text ||
      context.medicationCodeableConcept.coding?.[0]?.display ||
      null
    );
  }

  const orders = context.draftOrders?.entry || context.draftOrders || [];
  for (const e of orders) {
    const r = e.resource || e;
    if (r.resourceType === "MedicationRequest" || r.resourceType === "MedicationOrder") {
      const c = r.medicationCodeableConcept;
      if (c) return c.text || c.coding?.[0]?.display || null;
    }
  }
  return null;
};

// ---------------------------------------------------------------------------
// Drug-name normalization
// ---------------------------------------------------------------------------

/**
 * Normalize a medication display string to a short name suitable for
 * searching the FDA label index and for keyword-matching in this code.
 *
 *   "Danazol 50 MG Oral Capsule"    -> "danazol"
 *   "Lisinopril 10 MG Oral Tablet" -> "lisinopril"
 *   "Amoxicillin 120 MG/ML / clavulanate potassium 8.58 MG/ML Oral Suspension"
 *                                    -> "amoxicillin"
 *
 * Returns null if the string is too short / non-drug-like.
 */
export const normalizeDrugName = (s) => {
  if (typeof s !== "string") return null;
  // Drop everything from the first digit onward.
  const beforeStrength = s.split(/\d/)[0].trim();
  const head = (beforeStrength || s).replace(/[(),]/g, " ").trim();
  const words = head.split(/\s+/).filter((w) => w.length > 2);
  if (words.length === 0) return null;
  return words[0].toLowerCase();
};

// ---------------------------------------------------------------------------
// openFDA helpers
// ---------------------------------------------------------------------------

/**
 * openFDA returns most text fields as arrays of strings (one per
 * available label). For card display we just need the first non-empty
 * value.
 */
export const pickFirst = (v) => {
  if (Array.isArray(v)) return v.find((x) => typeof x === "string" && x.trim()) || undefined;
  if (typeof v === "string" && v.trim()) return v;
  return undefined;
};

/**
 * Filters an openFDA result set down to the label that actually matches
 * the drug we searched for. openFDA's `search` is fuzzy — querying for
 * "metformin" can return a Sitagliptin/Metformin combo label or a label
 * whose text mentions metformin incidentally. We trust the result only if
 * the label's own generic_name or brand_name list contains our drug as a
 * substring.
 */
export const pickMatchingLabel = (results, drugName) => {
  if (!Array.isArray(results) || !drugName) return undefined;
  const needle = drugName.toLowerCase();
  return results.find((r) => {
    const names = [...(r.generic_name || []), ...(r.brand_name || [])];
    return names.some((n) => typeof n === "string" && n.toLowerCase().includes(needle));
  });
};
