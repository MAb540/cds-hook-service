/**
 * Provider configuration for the SMART-on-FHIR OAuth + FHIR target.
 *
 * The portal supports two FHIR providers out of the box:
 *   - `epic`    — Epic FHIR R4 (production target for the clinician portal)
 *   - `openemr` — OpenEMR (used for local dev / learning)
 *
 * Selection is driven by the `FHIR_PROVIDER` env var (default: `epic`).
 *
 * ## Two-client model
 *
 * Epic (and OpenEMR in production) require TWO registered OAuth clients:
 *  1. **Backend CDS service client** (client_credentials)
 *      - Used by the CDS Hooks service to query FHIR in the background,
 *        before the clinician engages with a card
 *      - Has `system/*` scopes (acts as a system, no user)
 *      - Set via `EPIC_SYSTEM_CLIENT_ID` / `EPIC_SYSTEM_CLIENT_SECRET`
 *        (or `SYSTEM_CLIENT_ID` / `SYSTEM_CLIENT_SECRET`)
 *
 * Both clients share the same `iss` and the same FHIR base URL.
 */

const requireEnv = (name: string) => {
  const v = process.env[name] || "test";
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
};

const buildEpic = () => {
  const iss = requireEnv("EPIC_ISS");

  console.log("FHIR provider: epic", iss);

  const issClean = iss.replace(/\/$/, "");
  // Epic's OAuth2 endpoints live at the host root, not under the FHIR base.
  const oauthBase = issClean.replace(/\/api\/FHIR\/R4$/, "");

  return Object.freeze({
    name: "epic",
    iss: issClean,
    fhirBaseUrl: issClean,

    authorizeUrl: `${oauthBase}/oauth2/authorize`,
    tokenUrl: `${oauthBase}/oauth2/token`,
    introspectUrl: null,

    supportsIntrospection: false,
    supportsClientCredentials: true,
    systemClient: Object.freeze({
      clientId: requireEnv("EPIC_SYSTEM_CLIENT_ID"),
      // No clientSecret — backend OAuth uses private_key_jwt auth (see
      // oauth-client.mjs + keystore.mjs). Epic hosts our public key at
      // PUBLIC_URL/.well-known/jwks.json (the JKU).
      authMethod: "private_key_jwt",
      scope: [
        "system/Patient.read",
        "system/Observation.read",
        "system/Condition.read",
        "system/Encounter.read",
        "system/MedicationRequest.read",
        "system/MedicationStatement.read",
        "system/AllergyIntolerance.read",
        "system/Procedure.read",
        "system/Immunization.read",
        "system/DocumentReference.read",
        "system/DiagnosticReport.read",
      ].join(" "),
    }),
  });
};

const buildProvider = (name: string) => {
  switch (name) {
    case "epic":
      return buildEpic();
    default:
      throw new Error(
        `Unknown FHIR_PROVIDER: ${name}. Expected "epic" or "openemr".`,
      );
  }
};

export const PROVIDER = buildProvider(process.env.FHIR_PROVIDER || "epic");
