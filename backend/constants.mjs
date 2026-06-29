/**
 * Shared constants used across the backend (currently the OAuth/OpenEMR router).
 *
 * All OpenEMR endpoints and the portal's own callback/frontend URLs live here
 * so they can be swapped between local dev, staging, and production without
 * touching route handlers.
 */

const OPENEMR_BASE_URL = "http://localhost:8300";

export const OPENEMR_AUTHORIZE_URL = `${OPENEMR_BASE_URL}/oauth2/default/authorize`;
export const OPENEMR_TOKEN_URL = `${OPENEMR_BASE_URL}/oauth2/default/token`;
export const OPENEMR_INTROSPECT_URL = `${OPENEMR_BASE_URL}/oauth2/default/introspect`;
export const OPENEMR_FHIR_BASE_URL = `${OPENEMR_BASE_URL}/apis/default/fhir`;

export const BACKEND_REDIRECT_URI = "http://localhost:4000/signin/callback";
export const FRONTEND_URL = "http://localhost:3000";

export const OPEN_EMR_CLIENT_ID = process.env.CLIENT_ID;
export const OPEN_EMR_CLIENT_SECRET = process.env.CLIENT_SECRET;
