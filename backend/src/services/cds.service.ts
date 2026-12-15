import { childLogger } from "../logger.js";
import {
  getAllergies,
  getConditions,
  getMedicationRequests,
} from "../fhir-system.js";
import { searchDrugLabels, searchRecalls } from "../external/fda.mjs";
import {
  blackBoxWarningCard,
  buildCard,
  contraindicationCard,
  drugInteractionCard,
  drugRecallCard,
  duplicateTherapyCard,
  SERVICE_SOURCE,
} from "../cds/cards.mjs";
import { findDuplicates } from "../cds/drug-classes.mjs";
import { matchContraindication } from "../cds/contraindications.mjs";
import { buildDiscoveryCatalog } from "../cds/prefetch.mjs";
import {
  extractAllergenNames,
  extractConditionNames,
  extractDraftDrug,
  extractMedNames,
  normalizeDrugName,
  pickFirst,
  pickMatchingLabel,
} from "../cds/utils.mjs";
import type { ContentfulStatusCode } from "hono/utils/http-status";

const log = childLogger("cds.router");

type CdsHookBody = {
  hook: "patient-view" | "order-select" | string;
  context: {
    patientId?: string;
    draftOrders?: unknown;
    medicationCodeableConcept?: unknown;
  };
  prefetch?: {
    medications?: Record<string, unknown>[];
    conditions?: unknown;
    allergies?: unknown;
  };
};

class CdsService {
  getCDSCatalog() {
    return {
      res: buildDiscoveryCatalog(),
      status: 200 as ContentfulStatusCode,
    };
  }

  async getCDSCard(
    body: CdsHookBody,
    requestLog?: ReturnType<typeof childLogger>,
  ) {
    const { hook, context, prefetch } = body;
    const patientId = context?.patientId;
    const reqLog = requestLog ?? log;
    const hookLog = reqLog.child({ hook, patientId });

    if (!patientId) {
      hookLog.warn("missing patientId in hook context");
      return {
        res: { error: "Hook context is missing patientId" },
        status: 400 as ContentfulStatusCode,
      };
    }

    hookLog.info("handling hook");

    try {
      const cards = [];
      if (hook === "patient-view") {
        cards.push(
          ...(await this.handlePatientView(patientId, prefetch, hookLog)),
        );
      } else if (hook === "order-select") {
        console.log("order-select: ", "context", context, "prefetch", prefetch);
        cards.push(
          ...(await this.handleOrderSelect(
            patientId,
            context,
            prefetch,
            hookLog,
          )),
        );
      } else {
        return {
          res: { error: `Unsupported hook: ${hook}` },
          status: 400 as ContentfulStatusCode,
        };
      }

      hookLog.info({ cardCount: cards.length }, "hook complete");

      return {
        res: { cards },
        status: 200 as ContentfulStatusCode,
      };
    } catch (err: any) {
      hookLog.error(
        { err: String(err), stack: err?.stack },
        "hook handler crashed",
      );
      return {
        res: { error: "Internal service error" },
        status: 500 as ContentfulStatusCode,
      };
    }
  }

  // ---------------------------------------------------------------------------
  // Hook implementations
  // ---------------------------------------------------------------------------

  /**
   * patient-view handler.
   *
   * For each active medication the patient is on, check the FDA label for:
   *   - active recalls (Card 1)
   *   - black-box warnings (Card 2)
   *   - drug-disease contraindications (Card 3)
   *
   * Plus a pure-chart check for duplicate therapy (Card 4).
   *
   * Returns one card per finding.
   */
  async handlePatientView(patientId: string, prefetch: any, logger: any) {
    const log = logger ?? childLogger("cds.handlePatientView");
    const cards: Record<string, unknown>[] = [];

    // Pull the patient's active meds. Prefetch first (Epic populates this
    // in production); fall back to a system-context FHIR query for the
    // sandbox and any environment where prefetch is absent.

    const extractedMedNames = extractMedNames(prefetch?.medications);

    const meds =
      extractedMedNames.length > 0
        ? extractedMedNames
        : extractMedNames(
            await getMedicationRequests(patientId, {
              status: "active",
              count: 20,
            }).then((b: any) => b?.entry?.map((e: any) => e.resource) || []),
          );

    if (!meds.length) {
      log.debug("no active meds, skipping patient-view cards");
      return cards;
    }

    // Same pattern for conditions — used by the contraindication card.

    const extractedConditionName = extractConditionNames(prefetch?.conditions);

    const conditions =
      extractedConditionName.length > 0
        ? extractedConditionName
        : extractConditionNames(
            await getConditions(patientId, {
              status: "active",
              count: 20,
            }).then((b: any) => b?.entry?.map((e: any) => e.resource) || []),
          );

    log.debug(
      { medCount: meds.length, conditionCount: conditions.length },
      "patient-view inputs",
    );

    // Card 4 — Duplicate therapy. Pure chart check; no FDA call. Runs
    // once over the full med list and produces one card per duplicated
    // class.
    for (const dup of findDuplicates(meds)) {
      cards.push(duplicateTherapyCard(dup));
    }

    // Cap concurrent FDA calls so we don't hammer the public API.
    for (const drug of meds.slice(0, 5)) {
      const drugName = normalizeDrugName(drug) || drug;
      const [labels, recalls] = await Promise.allSettled([
        searchDrugLabels(drugName, { limit: 10 }),
        searchRecalls(drugName, { limit: 3 }),
      ]);

      if (labels.status === "rejected") {
        log.warn(
          { drug, err: String(labels.reason) },
          "FDA label search failed",
        );
      }
      if (recalls.status === "rejected") {
        log.warn(
          { drug, err: String(recalls.reason) },
          "FDA recall search failed",
        );
      }

      // Card 2 — FDA Boxed Warning.
      if (labels.status === "fulfilled") {
        const label = pickMatchingLabel(labels.value, drugName);
        if (label?.boxed_warning) {
          const w = pickFirst(label.boxed_warning);
          if (w) {
            cards.push(blackBoxWarningCard({ drug, warning: w.slice(0, 600) }));
          }
        }
      }

      // Card 3 — Drug-disease contraindication. Match the label's
      // `contraindications` text against the patient's active conditions
      // using a curated keyword table (see ./contraindications.mjs).
      if (conditions.length && labels.status === "fulfilled") {
        const label = pickMatchingLabel(labels.value, drugName);
        if (label) {
          const evidence = pickFirst(label.contraindications) || "";
          const match = matchContraindication(
            drug,
            conditions,
            evidence.slice(0, 600),
          );
          if (match) {
            cards.push(
              contraindicationCard({
                drug: match.drug,
                condition: match.condition,
                evidence: match.evidence,
              }),
            );
          }
        }
      }

      // Card 1 — Active FDA recall.
      if (recalls.status === "fulfilled" && recalls.value?.length) {
        const matchingRecalls = recalls.value.filter((r: any) => {
          const desc = (r.product_description || "").toLowerCase();
          return desc.includes(drugName);
        });
        const activeRecall: any = matchingRecalls.find((r: any) => {
          const status = (r.status || "").toLowerCase();
          const cls = (r.classification || "").toLowerCase();
          const isActive = status === "ongoing" || status === "pending";
          const isActionable = /class\s*i\b|class\s*ii\b/.test(cls);
          return isActive && isActionable;
        });

        if (activeRecall) {
          cards.push(
            drugRecallCard({
              drug,
              recall: {
                reason:
                  pickFirst(activeRecall.reason_for_recall) ||
                  "(no reason given)",
                classification:
                  pickFirst(activeRecall.classification) || "Unknown",
                status: pickFirst(activeRecall.status) || "Unknown",
                recall_number: pickFirst(activeRecall.recall_number),
                initiation_date: pickFirst(activeRecall.recall_initiation_date),
                product_description: pickFirst(
                  activeRecall.product_description,
                ),
              },
            }),
          );
        }
      }
    }

    return cards;
  }

  /**
   * order-select handler.
   *
   * Compares the draft order's medication against the patient's active
   * medications (interaction check via the draft drug's FDA label) and
   * known allergies (substring match). Issues one card per finding.
   */
  async handleOrderSelect(
    patientId: string,
    context: any,
    prefetch: any,
    logger: any,
  ) {
    // Allow direct callers (e.g. tests) to omit the logger.
    const log = logger ?? childLogger("cds.handleOrderSelect");

    const cards: Record<string, unknown>[] = [];

    const draftDrug = extractDraftDrug(context);
    console.log(
      "draftDrug: ",
      draftDrug,
      "context: ",
      context,
      "prefetch: ",
      prefetch,
    );
    if (!draftDrug) {
      log.debug("no draft drug in order-select context");
      return cards;
    }
    const draftDrugName = normalizeDrugName(draftDrug);
    console.log("draftDrugName: ", draftDrugName, "draftDrug: ", draftDrug);
    if (!draftDrugName) {
      log.debug({ draftDrug }, "could not normalize draft drug");
      return cards;
    }

    const extractedMedNames = extractMedNames(prefetch?.medications);

    const activeMeds =
      extractedMedNames.length > 0
        ? extractedMedNames
        : await getMedicationRequests(patientId, {
            status: "active",
            count: 20,
          }).then((b: any) => b?.entry?.map((e: any) => e.resource) || []);

    console.log("activeMeds: ", activeMeds, "prefetch: ", prefetch);

    // 1. Drug-drug interactions: look up the draft drug's label and
    //    check whether any of the patient's active meds is mentioned.
    for (const active of activeMeds.slice(0, 10)) {
      const activeName = normalizeDrugName(active);
      if (!activeName) continue;
      const labels = await searchDrugLabels(draftDrugName, { limit: 1 }).catch(
        () => [],
      );
      const interactions = labels?.[0]?.drug_interactions?.[0] || "";
      if (interactions && interactions.toLowerCase().includes(activeName)) {
        cards.push(
          drugInteractionCard({
            drug: draftDrug,
            interactsWith: active,
            evidence: interactions.slice(0, 600),
          }),
        );
        break; // one interaction card per draft order is enough
      }
    }

    // 2. Allergy check: substring-match the draft drug against the
    //    patient's recorded allergens. Naive but conservative.

    const extractedAllergenNames = extractAllergenNames(prefetch?.allergies);

    const allergies =
      extractedAllergenNames?.length > 0
        ? extractedAllergenNames
        : await getAllergies(patientId, { count: 20 }).then(
            (b: any) => b?.entry?.map((e: any) => e.resource) || [],
          );

    for (const allergen of allergies.slice(0, 10)) {
      const allergenName = normalizeDrugName(allergen);
      if (!allergenName) continue;
      if (draftDrugName.includes(allergenName)) {
        cards.push(
          buildCard({
            summary: `Possible allergy: patient is allergic to ${allergen}, new order is ${draftDrug}`,
            indicator: "critical",
            title: "Allergy Alert",
            detail: `The patient has a recorded allergy to **${allergen}**. The draft order is for **${draftDrug}**.`,
            source: SERVICE_SOURCE,
          }),
        );
        break;
      }
    }

    return cards;
  }
}

const cdsService = new CdsService();

export default Object.freeze(cdsService);
