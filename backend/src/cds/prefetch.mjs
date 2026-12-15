/**
 * CDS Hooks discovery payload.
 *
 * The `prefetch` template strings use CDS Hooks template substitution
 * (`{{context.patientId}}`, etc.). The EHR evaluates them at call time.
 * Keep these in sync with the Epic-side OurPractice Advisory (LGL)
 * record; the EHR admin pastes each key/value into that record.
 */

export const SERVICE_ID = "clinician-portal-cds";
export const SERVICE_TITLE = "Clinician Portal CDS";
export const SERVICE_DESC =
  "Cross-references patient medications against FDA labels for interactions, black-box warnings, active recalls, and contraindications against the patient's active conditions. Also detects duplicate-therapy overlap within a drug class.";

export const PREFETCH_PATIENT = "patient/{{context.patientId}}";
export const PREFETCH_MEDS =
  "MedicationRequest?patient={{context.patientId}}&status=active";
export const PREFETCH_CONDITIONS =
  "Condition?patient={{context.patientId}}&clinical-status=active";
export const PREFETCH_MED_STMT = "MedicationStatement?patient={{context.patientId}}";
export const PREFETCH_ALLERGIES = "AllergyIntolerance?patient={{context.patientId}}";
export const PREFETCH_DOCS =
  "DocumentReference?patient={{context.patientId}}&category=clinical-note";

/**
 * The discovery catalog. Returned as the response body of
 * `GET /cds-services`.
 */
export const buildDiscoveryCatalog = () => ({
  services: [
    {
      hook: "patient-view",
      id: SERVICE_ID,
      title: SERVICE_TITLE,
      description: SERVICE_DESC,
      prefetch: {
        patient: PREFETCH_PATIENT,
        medications: PREFETCH_MEDS,
        conditions: PREFETCH_CONDITIONS,
        medicationStatements: PREFETCH_MED_STMT,
        allergies: PREFETCH_ALLERGIES,
        clinicalNotes: PREFETCH_DOCS,
      },
    },
    {
      hook: "order-select",
      id: SERVICE_ID,
      title: SERVICE_TITLE,
      description:
        "Checks a draft order (medication, lab, imaging) against the patient's record and external sources before the clinician signs it.",
      prefetch: {
        patient: PREFETCH_PATIENT,
        medications: PREFETCH_MEDS,
        allergies: PREFETCH_ALLERGIES,
      },
    },
  ],
});
