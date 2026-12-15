# Epic CDS Hooks Service — Backend

A Node.js / [Hono](https://hono.dev) service that implements the
[CDS Hooks 1.1](https://cds-hooks.org/specification/1.1/) specification for Epic.

Epic calls this service when the `patient-view` or `order-select` hook fires. The
service looks up the patient's medications (prefetch first, then system-context
FHIR), cross-references them against [openFDA](https://open.fda.gov) drug labels,
and returns decision-support cards.

## What it does

### Hooks

| Hook           | When Epic calls                     | Cards returned                                                        |
| -------------- | ----------------------------------- | --------------------------------------------------------------------- |
| `patient-view` | Clinician opens a patient's chart   | Boxed warning, FDA recall, contraindication, duplicate therapy        |
| `order-select` | Clinician selects a draft order     | Drug–drug interaction, allergy alert                                  |

### Card types

- **FDA Boxed Warning** (`critical`) — the drug's label carries a `boxed_warning`.
- **FDA Recall** (`critical` / `warning`) — the drug has an active Class I/II recall.
- **Contraindication** (`critical`) — the FDA label contraindicates a condition the patient has.
- **Duplicate therapy** (`warning`) — two or more active drugs share a pharmacological class.
- **Drug–drug interaction** (`warning`) — the draft order's label mentions an active medication.
- **Allergy alert** (`critical`) — the draft order matches a recorded allergen.

## Project structure

```
backend/
├── src/
│   ├── server.ts                  # Hono app, CORS, JWKS route
│   ├── providers.ts               # Epic FHIR/OAuth endpoints + system scopes
│   ├── oauth-client.ts            # client_credentials + private_key_jwt
│   ├── keystore.ts                # auto-generated ECDSA P-256 keypair + JWKS
│   ├── fhir-system.ts             # system-context FHIR query helper
│   ├── logger.ts                  # pino logger
│   ├── http-logger.ts             # per-request logging middleware
│   ├── constants.ts               # shared constants
│   ├── controllers/
│   │   └── cds.controller.ts      # CDS Hooks routes
│   ├── services/
│   │   └── cds.service.ts         # hook handlers (patient-view, order-select)
│   ├── cds/
│   │   ├── prefetch.mjs           # discovery catalog + prefetch templates
│   │   ├── cards.mjs              # card builders
│   │   ├── contraindications.mjs  # drug → condition keyword table
│   │   ├── drug-classes.mjs       # drug → pharmacological class table
│   │   └── utils.mjs              # FHIR/openFDA extraction + name normalization
│   └── external/
│       └── fda.mjs                # openFDA client (labels, events, recalls)
├── tests/
│   └── test-cds-handler.mjs       # local smoke test
├── .env.example
└── package.json
```

## How it works

### 1. Authentication (Backend OAuth 2.0)

The service uses Epic's **Backend OAuth 2.0** flow with `client_credentials` +
`private_key_jwt`:

1. On first run, `keystore.ts` generates an **ECDSA P-256** keypair and saves it to
   `.keys/` next to the running module (`src/.keys/` in dev, `dist/.keys/` for the
   bundle).
2. The public key is exposed as a JWK Set at `/.well-known/jwks.json`.
3. To get a token, `oauth-client.ts` signs a client-assertion JWT
   (`iss`/`sub` = client id, `aud` = token URL, `exp` = +5 min) and posts it to
   Epic's token endpoint.
4. The access token is cached in memory until ~60s before expiry.

Register `PUBLIC_URL/.well-known/jwks.json` as the **JKU** on the Epic Backend
OAuth app.

### 2. Hook handling

For each hook, the service prefers the data Epic sends in `prefetch` and falls back
to system-context FHIR queries (`fhir-system.ts`) when prefetch is absent.

### 3. External data

Drug-safety data comes from openFDA:

- `drug/label.json` — boxed warnings, contraindications, interactions
- `drug/enforcement.json` — recalls

openFDA is free for low volume; set `FDA_API_KEY` for higher volume.

## Prerequisites

- **Node.js 18+** (tested on v24). ESM project (`"type": "module"`).
- An **Epic** environment with:
  - A **Backend OAuth 2.0 app** (provides `EPIC_SYSTEM_CLIENT_ID`).
  - Its **JKU** set to `PUBLIC_URL/.well-known/jwks.json`.
  - The system scopes listed in `providers.ts` granted.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

| Variable                  | Required | Description                                                            |
| ------------------------- | -------- | ---------------------------------------------------------------------- |
| `PORT`                    | no       | HTTP port (default `4000`)                                             |
| `PUBLIC_URL`              | yes      | Public URL of this service (used for the JKU and card attribution)     |
| `EPIC_ISS`                | yes      | Epic FHIR base URL, e.g. `https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4` |
| `EPIC_SYSTEM_CLIENT_ID`   | yes      | Backend OAuth client id                                                |
| `FDA_API_KEY`             | no       | openFDA API key (recommended for production volumes)                   |
| `PRIVATE_KEY_JWT_BYPASS`  | no       | Dev-only: skip the real token request and return a stub token          |
| `NODE_ENV`                | no       | Set to `production` for JSON logs                                      |

## Run locally

```bash
npm run dev
```

Runs `tsx --watch` with `.env` loaded; auto-reloads on change. Listens on
`http://localhost:4000`.

### Smoke test

```bash
# Service discovery
curl -i http://localhost:4000/cds-services

# JWK Set (register this URL as the JKU on Epic)
curl -i http://localhost:4000/.well-known/jwks.json
```

## Build & run in production

```bash
npm run build   # typecheck (tsc --noEmit) + esbuild bundle
npm run prod    # node --env-file=.env dist/server.js
```

`npm run build` produces a single `dist/server.js` bundle.

## Routes

| Method | Path                          | Purpose                                        |
| ------ | ----------------------------- | ---------------------------------------------- |
| GET    | `/.well-known/jwks.json`      | Public JWK Set (Epic's JKU)                    |
| GET    | `/cds-services`               | CDS Hooks service discovery                    |
| POST   | `/cds-services/:id`           | Hook handler (`patient-view`, `order-select`)  |
| POST   | `/cds-services/:id/feedback`  | Feedback endpoint (logged)                     |

## Notes & caveats

- **This is a reference implementation**, not a production-hardened CDS service.
  The drug-safety logic uses substring matching and small curated tables; it is
  deliberately conservative and is not validated for clinical use.
- **CORS** currently allows all origins (`origin: "*"`).
- **Incoming hook requests are not authenticated** — the EHR's `Authorization`
  bearer token is not validated. Add JWT verification before real deployment.
- **Keys are auto-generated**; persist the `.keys/` directory so the JKU stays
  stable across restarts/redeploys. A rebuilt `dist/` bundle generates a new key
  unless the existing keys are preserved.
- **Token cache is in-memory only**; use a shared cache (e.g. Redis) if running
  multiple instances.
- `PRIVATE_KEY_JWT_BYPASS=true` returns a stub system token for local development
  and must not be enabled in production.
