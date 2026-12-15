/**
 * Drug → class table for duplicate-therapy detection.
 *
 * Each entry maps a generic drug name (lowercased substring) to a
 * pharmacological class. The CDS service groups a patient's active
 * medications by class; if any class has 2+ members, the duplicate-therapy
 * card fires.
 *
 * Source: FDA pharmacologic class (FDA EPC) plus common clinical
 * groupings. Deliberately narrow — false positives on duplicate therapy
 * are noisy; we only want to flag combinations that are almost always
 * unintentional.
 *
 * Order matters when a drug could match multiple classes (e.g.
 * "aspirin" → antiplatelet / NSAID / salicylate). The first match wins.
 */

const TABLE = [
  // ACE inhibitors
  { drug: "lisinopril", drugClass: "ACE inhibitor" },
  { drug: "enalapril", drugClass: "ACE inhibitor" },
  { drug: "ramipril", drugClass: "ACE inhibitor" },
  { drug: "benazepril", drugClass: "ACE inhibitor" },
  { drug: "fosinopril", drugClass: "ACE inhibitor" },
  { drug: "quinapril", drugClass: "ACE inhibitor" },
  { drug: "captopril", drugClass: "ACE inhibitor" },

  // ARBs
  { drug: "losartan", drugClass: "ARB" },
  { drug: "valsartan", drugClass: "ARB" },
  { drug: "irbesartan", drugClass: "ARB" },
  { drug: "olmesartan", drugClass: "ARB" },
  { drug: "candesartan", drugClass: "ARB" },
  { drug: "telmisartan", drugClass: "ARB" },

  // Statins
  { drug: "atorvastatin", drugClass: "statin" },
  { drug: "simvastatin", drugClass: "statin" },
  { drug: "rosuvastatin", drugClass: "statin" },
  { drug: "pravastatin", drugClass: "statin" },
  { drug: "lovastatin", drugClass: "statin" },
  { drug: "fluvastatin", drugClass: "statin" },
  { drug: "pitavastatin", drugClass: "statin" },

  // PPIs
  { drug: "omeprazole", drugClass: "PPI" },
  { drug: "pantoprazole", drugClass: "PPI" },
  { drug: "lansoprazole", drugClass: "PPI" },
  { drug: "esomeprazole", drugClass: "PPI" },
  { drug: "dexlansoprazole", drugClass: "PPI" },
  { drug: "rabeprazole", drugClass: "PPI" },

  // SSRIs
  { drug: "fluoxetine", drugClass: "SSRI" },
  { drug: "sertraline", drugClass: "SSRI" },
  { drug: "paroxetine", drugClass: "SSRI" },
  { drug: "citalopram", drugClass: "SSRI" },
  { drug: "escitalopram", drugClass: "SSRI" },
  { drug: "fluvoxamine", drugClass: "SSRI" },

  // SNRIs
  { drug: "venlafaxine", drugClass: "SNRI" },
  { drug: "desvenlafaxine", drugClass: "SNRI" },
  { drug: "duloxetine", drugClass: "SNRI" },
  { drug: "levomilnacipran", drugClass: "SNRI" },

  // NSAIDs (excluding aspirin, which is in the antiplatelet slot)
  { drug: "ibuprofen", drugClass: "NSAID" },
  { drug: "naproxen", drugClass: "NSAID" },
  { drug: "diclofenac", drugClass: "NSAID" },
  { drug: "celecoxib", drugClass: "NSAID" },
  { drug: "meloxicam", drugClass: "NSAID" },
  { drug: "piroxicam", drugClass: "NSAID" },
  { drug: "indomethacin", drugClass: "NSAID" },
  { drug: "ketorolac", drugClass: "NSAID" },
  { drug: "sulindac", drugClass: "NSAID" },

  // Benzodiazepines
  { drug: "alprazolam", drugClass: "benzodiazepine" },
  { drug: "lorazepam", drugClass: "benzodiazepine" },
  { drug: "diazepam", drugClass: "benzodiazepine" },
  { drug: "clonazepam", drugClass: "benzodiazepine" },
  { drug: "temazepam", drugClass: "benzodiazepine" },
  { drug: "midazolam", drugClass: "benzodiazepine" },

  // Opioids
  { drug: "oxycodone", drugClass: "opioid" },
  { drug: "hydrocodone", drugClass: "opioid" },
  { drug: "morphine", drugClass: "opioid" },
  { drug: "fentanyl", drugClass: "opioid" },
  { drug: "tramadol", drugClass: "opioid" },
  { drug: "codeine", drugClass: "opioid" },

  // DOACs
  { drug: "apixaban", drugClass: "DOAC" },
  { drug: "rivaroxaban", drugClass: "DOAC" },
  { drug: "dabigatran", drugClass: "DOAC" },
  { drug: "edoxaban", drugClass: "DOAC" },
];

/**
 * Looks up the class for a given drug display name. Returns the class
 * string or undefined if the drug is not in the table.
 */
export const classOf = (drugName) => {
  if (!drugName) return undefined;
  const lower = drugName.toLowerCase();
  return TABLE.find((r) => lower.includes(r.drug))?.drugClass;
};

/**
 * Given a list of patient medication display strings, groups them by
 * drug class and returns only the classes that have 2+ members.
 *
 *   [{ drugClass: "ACE inhibitor", members: ["Lisinopril 10 MG", "Enalapril 5 MG"] }]
 */
export const findDuplicates = (meds) => {
  if (!Array.isArray(meds) || meds.length === 0) return [];

  // Map of class -> [{ drug, displayName }]. Preserve order via insertion.
  const byClass = new Map();
  for (const displayName of meds) {
    if (typeof displayName !== "string" || !displayName.trim()) continue;
    const klass = classOf(displayName);
    if (!klass) continue;
    if (!byClass.has(klass)) byClass.set(klass, []);
    byClass.get(klass).push(displayName);
  }

  return Array.from(byClass.entries())
    .filter(([, members]) => members.length >= 2)
    .map(([drugClass, members]) => ({ drugClass, members }));
};
