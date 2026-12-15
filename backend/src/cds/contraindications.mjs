/**
 * Drug → condition-keywords table for contraindication detection.
 *
 * Each entry maps a generic drug name (lowercased, first word) to a list
 * of keywords that, if found in any of the patient's active `Condition`
 * display text, should fire a contraindication card.
 *
 * Matching is keyword-in-condition-text. Keywords are lowercase substrings.
 * They are deliberately narrow — false positives on contraindications are
 * unsafe. If the FDA label uses a phrase we don't list here, the match
 * is missed; that's the safer failure mode.
 *
 * Source for the table: openFDA drug label `contraindications` fields,
 * curated to the most common, high-impact warnings.
 */

const TABLE = [
  { drug: "metformin", drugClass: "biguanide", keywords: ["severe renal", "kidney failure", "renal failure", "eGFR <30", "metabolic acidosis", "lactic acidosis"] },
  { drug: "warfarin", drugClass: "vitamin K antagonist", keywords: ["pregnan", "active bleeding", "intracranial hemorrhage", "intracranial bleeding"] },
  { drug: "apixaban", drugClass: "DOAC", keywords: ["active bleeding", "active pathological bleeding"] },
  { drug: "rivaroxaban", drugClass: "DOAC", keywords: ["active bleeding", "active pathological bleeding"] },
  { drug: "ibuprofen", drugClass: "NSAID", keywords: ["active bleeding", "active peptic ulcer", "severe renal", "third trimester", "pregnan"] },
  { drug: "naproxen", drugClass: "NSAID", keywords: ["active bleeding", "active peptic ulcer", "severe renal", "third trimester", "pregnan"] },
  { drug: "aspirin", drugClass: "antiplatelet / NSAID", keywords: ["active bleeding", "bleeding ulcer", "aspirin allergy", "aspirin-exacerbated", "severe asthma"] },
  { drug: "clopidogrel", drugClass: "antiplatelet", keywords: ["active bleeding", "active pathological bleeding"] },
  { drug: "lisinopril", drugClass: "ACE inhibitor", keywords: ["pregnan", "angioedema", "bilateral renal artery stenosis"] },
  { drug: "losartan", drugClass: "ARB", keywords: ["pregnan", "bilateral renal artery stenosis"] },
  { drug: "spironolactone", drugClass: "potassium-sparing diuretic", keywords: ["hyperkalemia", "anuria", "acute renal"] },
  { drug: "simvastatin", drugClass: "statin", keywords: ["active liver disease", "acute liver", "liver failure"] },
  { drug: "atorvastatin", drugClass: "statin", keywords: ["active liver disease", "acute liver", "liver failure"] },
  { drug: "methotrexate", drugClass: "DMARD / antimetabolite", keywords: ["pregnan", "severe renal", "liver disease", "bone marrow suppression"] },
  { drug: "fluoxetine", drugClass: "SSRI", keywords: ["MAOI", "monoamine oxidase"] },
  { drug: "sertraline", drugClass: "SSRI", keywords: ["MAOI", "monoamine oxidase"] },
  { drug: "paroxetine", drugClass: "SSRI", keywords: ["MAOI", "monoamine oxidase"] },
  { drug: "tramadol", drugClass: "atypical opioid", keywords: ["MAOI", "monoamine oxidase", "seizure disorder", "uncontrolled epilepsy"] },
  { drug: "linezolid", drugClass: "oxazolidinone antibiotic", keywords: ["MAOI", "monoamine oxidase"] },
];

/**
 * Looks up the contraindication rule for a given drug name (any case).
 * Returns the rule object or undefined.
 */
export const findRule = (drugName) => {
  if (!drugName) return undefined;
  const lower = drugName.toLowerCase();
  return TABLE.find((r) => lower.includes(r.drug));
};

/**
 * Given a drug name and a list of patient condition display strings,
 * returns the first matched contraindication pair, or null.
 *
 *   { drug, condition, evidence: "<FDA contraindications excerpt>" }
 */
export const matchContraindication = (drugName, conditions, fdaEvidence) => {
  const rule = findRule(drugName);
  if (!rule) return null;
  if (!Array.isArray(conditions) || conditions.length === 0) return null;

  for (const cond of conditions) {
    if (typeof cond !== "string" || !cond.trim()) continue;
    const condLower = cond.toLowerCase();
    for (const kw of rule.keywords) {
      if (condLower.includes(kw)) {
        return {
          drug: drugName,
          condition: cond,
          keyword: kw,
          evidence: fdaEvidence,
        };
      }
    }
  }
  return null;
};
