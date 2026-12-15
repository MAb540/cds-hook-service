/**
 * CDS Hooks card builder.
 *
 * Constructs the JSON shape Epic (and any other CDS Hooks consumer)
 * expects for inline cards. Reference:
 *   https://cds-hooks.org/specification/1.1/#card-attributes
 */

/**
 * Card indicator (severity / urgency).
 * @typedef {"info" | "warning" | "critical"} CardIndicator
 */

/**
 * Suggestion types. `action` means a deep link into the app; `create` means
 * a proposed new resource to write back.
 *
 * @typedef {Object} CardSuggestion
 * @property {string} [label]
 * @property {string} [uuid]
 * @property {boolean} [isRecommended]
 * @property {{ type: "create", template: object } | { type: "delete", description: string } | { type: "update", description: string }} [action]
 */

/**
 * Source attribution for the card. Required by the spec.
 *
 * @typedef {Object} CardSource
 * @property {string} label
 * @property {string} [url]
 * @property {string} [icon]
 */

/**
 * @typedef {Object} Card
 * @property {string} summary             - One-line summary (required).
 * @property {CardIndicator} [indicator]  - Severity (default "info").
 * @property {string} [detail]            - Long-form markdown body.
 * @property {string} [title]             - Optional title.
 * @property {CardSource} source          - Required: who produced this card.
 * @property {string} [suggestion]        - Suggested action label.
 * @property {CardSuggestion[]} [suggestions]
 * @property {string} [selectionBehavior] - "at-most-one" or "any" (default "any").
 * @property {object[]} [links]           - External links.
 * @property {object[]} [extensions]      - Arbitrary key/value extensions.
 */

/**
 * Builds a CDS Hooks card object.
 *
 * @param {{
 *   summary: string,
 *   indicator?: CardIndicator,
 *   detail?: string,
 *   title?: string,
 *   source: CardSource,
 *   suggestions?: CardSuggestion[],
 *   links?: object[],
 * }} opts
 * @returns {Card}
 */
export const buildCard = ({
  summary,
  indicator = "info",
  detail,
  title,
  source,
  suggestions = [],
  links = [],
}) => ({
  summary,
  indicator,
  ...(title ? { title } : {}),
  ...(detail ? { detail } : {}),
  source,
  ...(suggestions.length > 0 ? { suggestions } : {}),
  ...(links.length > 0 ? { links } : {}),
});

/**
 * Standard "source" object for cards produced by this service.
 */
export const SERVICE_SOURCE = Object.freeze({
  label: "Clinician Portal CDS",
  url: process.env.PUBLIC_URL || "http://localhost:4000",
});

/**
 * Builds a card announcing a potential drug-drug interaction found by
 * cross-referencing the patient's active medications against the FDA label.
 *
 * @param {{ drug: string, interactsWith: string, evidence: string }} opts
 * @returns {Card}
 */
export const drugInteractionCard = ({ drug, interactsWith, evidence }) =>
  buildCard({
    summary: `Potential interaction: ${drug} + ${interactsWith}`,
    title: "Drug-Drug Interaction",
    indicator: "warning",
    detail: `The patient's active medication **${drug}** has a known interaction with **${interactsWith}** per the FDA label.\n\n${evidence}`,
    source: SERVICE_SOURCE,
    suggestions: [
      {
        label: "Review in Clinician Portal",
        type: "action",
        actions: [
          {
            type: "Launch",
            description: "Open the patient's medication list in the Clinician Portal",
          },
        ],
      },
    ],
  });

/**
 * Builds a card announcing a drug has an active FDA recall.
 *
 * @param {{
 *   drug: string,
 *   recall: {
 *     reason: string,
 *     classification: string,        // "Class I" | "Class II" | "Class III"
 *     status: string,                 // "Ongoing" | "Terminated" | "Completed" | "Pending"
 *     recall_number?: string,
 *     initiation_date?: string,
 *     product_description?: string
 *   }
 * }} opts
 * @returns {Card}
 */
export const drugRecallCard = ({ drug, recall }) => {
  const cls = (recall.classification || "").trim();
  const isClassI = /^class\s*i\b/i.test(cls);
  const isClassII = /^class\s*ii\b/i.test(cls);
  // Class I and II are clinically actionable; Class III is noise.
  const indicator = isClassI ? "critical" : isClassII ? "warning" : "info";

  const lines = [
    `**${drug}** has an active FDA recall.`,
    ``,
    `- **Classification**: ${cls || "Unknown"}`,
    `- **Status**: ${recall.status || "Unknown"}`,
  ];
  if (recall.recall_number) lines.push(`- **Recall #**: ${recall.recall_number}`);
  if (recall.initiation_date) lines.push(`- **Initiated**: ${recall.initiation_date}`);
  if (recall.reason) {
    lines.push(``, `**Reason**: ${recall.reason.slice(0, 400)}`);
  }
  if (recall.product_description) {
    lines.push(``, `**Affected product**: ${recall.product_description.slice(0, 200)}`);
  }
  lines.push(
    ``,
    `**Action**: confirm the patient's current supply is not from an affected lot by contacting their pharmacy.`,
  );

  return buildCard({
    summary: `Active FDA recall on ${drug} (${cls || "recall"})`,
    title: isClassI ? "FDA Recall — Class I" : "FDA Recall",
    indicator,
    detail: lines.join("\n"),
    source: { ...SERVICE_SOURCE, url: "https://api.fda.gov/drug/enforcement.json" },
  });
};

/**
 * Builds a card for a black-box warning on one of the patient's drugs.
 *
 * The FDA only populates the `boxed_warning` field on labels for drugs
 * with a Boxed Warning — the strongest safety label the FDA issues.
 * Surfacing this in front of the clinician at the point of prescribing
 * or review is one of the highest-value CDS Hooks use cases.
 *
 * @param {{ drug: string, warning: string }} opts
 * @returns {Card}
 */
export const blackBoxWarningCard = ({ drug, warning }) => {
  // Extract the leading "WARNING: <topic>" header from the boxed_warning
  // text so the clinician can tell at a glance what the warning is about.
  const head = warning.split(/[.\n]/)[0].slice(0, 120).trim();
  const summary = head ? `Boxed warning on ${drug}: ${head}` : `Boxed warning on ${drug}`;

  return buildCard({
    summary,
    title: "FDA Boxed Warning",
    indicator: "critical",
    detail: [
      `**${drug}** carries an FDA Boxed Warning — the strongest safety label the FDA issues.`,
      ``,
      `> ${warning}`,
      ``,
      `**Action**: review the full prescribing information, assess this patient against the warning criteria, and document the clinical decision.`,
    ].join("\n"),
    source: { ...SERVICE_SOURCE, url: "https://api.fda.gov/drug/label.json" },
  });
};

/**
 * Builds a card for a drug-disease contraindication: the patient is on a
 * drug whose FDA label contraindicates a condition they have.
 *
 * Strategy: the label's `contraindications` field is unstructured prose
 * (e.g. "Metformin is contraindicated in patients with severe renal
 * impairment (eGFR <30 mL/min/1.73m²)"). We can't reliably parse it,
 * so for each drug we maintain a small whitelist of condition keywords
 * to watch for. If any patient condition's display text contains one of
 * those keywords, the card fires.
 *
 * This is intentionally narrow — false positives are worse than missed
 * matches for contraindications. The whitelist is the place to add new
 * rules.
 *
 * @param {{
 *   drug: string,
 *   condition: string,            // Display name of the matched condition.
 *   evidence: string,            // Excerpt from the FDA contraindications text.
 * }} opts
 * @returns {Card}
 */
export const contraindicationCard = ({ drug, condition, evidence }) =>
  buildCard({
    summary: `${drug} contraindicated — patient has ${condition}`,
    title: "FDA Contraindication",
    indicator: "critical",
    detail: [
      `**${drug}** is contraindicated for this patient.`,
      ``,
      `FDA labeling identifies **${condition}** as a contraindication.`,
      ``,
      `> ${evidence}`,
      ``,
      `**Action**: review whether this drug should be continued, dose-adjusted, or replaced with an alternative.`,
    ].join("\n"),
    source: { ...SERVICE_SOURCE, url: "https://api.fda.gov/drug/label.json" },
  });

/**
 * Builds a card for duplicate therapy: the patient is on two or more
 * drugs from the same pharmacological class (e.g. two ACE inhibitors,
 * two SSRIs) that act on the same pathway.
 *
 * Detection is class-based: each drug has a `drugClass` string (lowercased
 * keyword like "ace-inhibitor", "ssri", "nsaid", "statin", "ppi"); the
 * card fires when the patient has two or more active prescriptions sharing
 * a class. The class list is intentionally small and conservative.
 *
 * @param {{
 *   drugClass: string,            // Human-readable, e.g. "ACE inhibitor"
 *   members: string[],            // Display names of the duplicate drugs.
 * }} opts
 * @returns {Card}
 */
export const duplicateTherapyCard = ({ drugClass, members }) =>
  buildCard({
    summary: `Possible duplicate therapy: ${drugClass}`,
    title: "Duplicate Therapy",
    indicator: "warning",
    detail: [
      `The patient is on two or more drugs from the **${drugClass}** class:`,
      ``,
      ...members.map((m) => `- ${m}`),
      ``,
      `These agents act on the same pharmacological pathway. Combination therapy may be intentional (e.g., resistant hypertension) or it may be a prescribing error.`,
      ``,
      `**Action**: review whether both are intentional. If unintentional, consider discontinuing the older or duplicate agent.`,
    ].join("\n"),
    source: { ...SERVICE_SOURCE, url: process.env.PUBLIC_URL || "http://localhost:4000" },
  });
