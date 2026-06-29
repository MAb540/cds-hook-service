# SMART on FHIR Patient Portal — OpenEMR + Medplum SDK

A reference/example patient portal demonstrating how to build a **SMART on FHIR** application against **OpenEMR**, using the **Medplum client-side SDK** on the frontend.

The app lets patients sign in to OpenEMR via the standard SMART OAuth2 flow and view their health records over FHIR, with Medplum's React components handling the FHIR UI.

Both the frontend and backend have their own READMEs with setup instructions:
- [`/backend`](./backend) — OAuth + FHIR proxy in front of OpenEMR (see its README)
- [`/frontend`](./frontend) — React patient UI built with the Medplum SDK (see its README)

> Note: This is intended as an exemplary/reference implementation of the Medplum client-side SDK talking to a SMART on FHIR–compliant EHR (OpenEMR), not a production-ready app.