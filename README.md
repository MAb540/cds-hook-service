# Epic CDS Hooks Service (FHIR + SMART on FHIR OAuth)

A reference **CDS Hooks** service for **Epic** that surfaces medication-safety
decision-support cards to clinicians at the point of care.

Epic's EHR calls the service (server-to-server) on two hooks — `patient-view`
and `order-select` — with the patient's FHIR context. The service cross-references
the patient's medications against [openFDA](https://open.fda.gov) drug labels and
returns CDS Hooks "cards" for:

- **FDA Boxed Warnings** — the strongest FDA safety label
- **Active FDA recalls** (Class I / II)
- **Drug–disease contraindications** — matched against the patient's active conditions
- **Duplicate therapy** — two or more drugs from the same pharmacological class
- **Drug–drug interactions** — draft order vs. active medications
- **Allergy alerts** — draft order vs. recorded allergies

## How it works

```
Epic EHR
   │  CDS Hooks (patient-view / order-select)
   ▼
Hono service (backend/)
   │  1. Backend OAuth 2.0 — client_credentials + private_key_jwt
   ├──────────────► Epic FHIR (medications / conditions / allergies)
   │
   └──────────────► openFDA (drug labels / recalls)
   ▼
CDS Hooks cards returned to Epic
```

Two properties worth calling out:

- **Backend OAuth** — the service authenticates to Epic as a system using the
  Backend OAuth 2.0 `client_credentials` grant with `private_key_jwt` client
  authentication (ES256 / P-256). The signing keypair is auto-generated, and its
  public JWK is served at `/.well-known/jwks.json` for Epic to fetch (the JKU).
- **Prefetch with system-FHIR fallback** — it prefers the data Epic sends in the
  hook's `prefetch`, and falls back to its own system-context FHIR queries when
  prefetch is absent.

## Repository layout

- [`/backend`](./backend) — the CDS Hooks service (Node.js + Hono + TypeScript).
  See its [README](./backend/README.md) for setup, configuration, and run commands.

## Status

This is a **reference implementation**. It demonstrates a working Epic CDS Hooks
integration — OAuth, JWKS, hook discovery, and card responses — but it is not a
production-hardened clinical decision-support system. The drug-safety matching is
intentionally simple (substring matching plus small curated tables); do not rely on
it for real patient care without further clinical validation.

## Quick start

```bash
cd backend
npm install
cp .env.example .env   # then fill in EPIC_ISS and EPIC_SYSTEM_CLIENT_ID
npm run dev            # http://localhost:4000
```

Full details are in [`backend/README.md`](./backend/README.md).
