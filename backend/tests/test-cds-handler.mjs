/**
 * Local smoke test for the four cards.
 *
 * Drives the patient-view handler directly with four synthetic patient
 * scenarios — no network to Epic, no test server required. openFDA is
 * called for real (free, no key, fast enough for a smoke test).
 *
 * Run with:  node controllers/test-cds-handler.mjs
 */

import { childLogger } from "../logger.mjs";
import { handlePatientView } from "./cds.controller.js";

const log = childLogger("test");

// CDS Hooks prefetch delivers resolved FHIR resources (flat array of
// MedicationRequest / Condition objects), not raw strings. Build that
// shape from the human-readable inputs the scenarios are written in.
const toMedResources = (displayNames) =>
  displayNames.map((text) => ({
    medicationCodeableConcept: { text },
  }));
const toCondResources = (displayNames) =>
  displayNames.map((text) => ({
    code: { text },
  }));

const render = async (label, meds, conditions) => {
  log.info({ scenario: label }, "running scenario");
  try {
    const cards = await handlePatientView("test-patient", {
      medications: toMedResources(meds),
      conditions: toCondResources(conditions),
    });
    log.info({ scenario: label, cardCount: cards.length }, "scenario complete");
    for (const [i, c] of cards.entries()) {
      log.info(
        {
          i: i + 1,
          indicator: c.indicator || "info",
          title: c.title || c.summary,
          summary: c.summary,
        },
        "card",
      );
    }
  } catch (err) {
    log.error({ err: String(err), stack: err?.stack }, "scenario crashed");
  }
};

await render(
  "metformin + severe renal impairment → expect contraindication card",
  ["metformin 500 MG", "lisinopril 10 MG", "atorvastatin 20 MG"],
  ["Severe renal impairment", "Hypertension"],
);

await render(
  "lisinopril + enalapril (both ACEi) → expect duplicate-therapy card",
  ["lisinopril 10 MG", "enalapril 5 MG", "metformin 500 MG"],
  ["Type 2 diabetes mellitus"],
);

await render(
  "warfarin + pregnancy → expect boxed warning + contraindication",
  ["warfarin 5 MG"],
  ["Pregnancy", "Atrial fibrillation"],
);

await render(
  "metformin + lisinopril + enalapril → expect contraindication (metformin?) + duplicate (ACEi)",
  ["metformin 500 MG", "lisinopril 10 MG", "enalapril 5 MG"],
  ["Hypertension"],
);
