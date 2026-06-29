# Patient Portal — Backend

A small Node.js / [Hono](https://hono.dev) backend that authenticates patients against an
**OpenEMR** OAuth2 identity provider and proxies authenticated **FHIR** requests to the
OpenEMR FHIR API. It is the thin backend for a React patient portal (the frontend runs
on `http://localhost:3000`).

## What it does

1. **OAuth2 sign-in** — Redirects the patient to OpenEMR's authorization endpoint with the
   FHIR scopes required by the portal, handles the callback, exchanges the authorization
   code for tokens, and stores the tokens in HTTP-only cookies.
2. **Session check** — Introspects the stored `access_token` against OpenEMR so the
   frontend can tell whether the patient is still signed in.
3. **FHIR proxy** — A catch-all proxy that forwards any `/apis/fhir/*` request to
   OpenEMR's FHIR API in the patient's authenticated context (Bearer token attached from
   the cookie).

## Project structure

```
backend/
├── server.mjs          # App entry: Hono app, middleware, route mounting, HTTP server
├── auth.router.mjs     # OAuth2 routes: /signin, /signin/callback, /apis/check-auth
├── fhir.router.mjs     # FHIR catch-all proxy: /apis/fhir/*
├── constants.mjs       # OpenEMR endpoints, redirect URIs, client credentials
├── .env.example        # Template for required environment variables
└── package.json
```

### How the pieces connect

```
Browser (frontend :3000)
        │
        │  /signin ─────────────────►  auth.router → OpenEMR /oauth2/default/authorize
        │  /signin/callback ◄──────  auth.router → OpenEMR /oauth2/default/token
        │  /apis/check-auth ──────►  auth.router → OpenEMR /oauth2/default/introspect
        │  /apis/fhir/* ──────────►  fhir.router → OpenEMR /apis/default/fhir/*
        │
        ▼
      Hono (server.mjs) ─── CORS for the frontend, JSON/plain-text responses
```

## Prerequisites

- **Node.js 18+** (tested on v24). ESM-only project (`"type": "module"`).
- A running **OpenEMR** instance reachable at the URL configured in `constants.mjs`
  (defaults to `http://localhost:8300`) with an OAuth2 client registered.
- The OAuth2 client must have `http://localhost:4000/signin/callback` registered as a
  redirect URI and `client_secret_post` selected as the authentication method.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your local env file from the template
cp .env.example .env

# 3. Fill in the values
#    PORT          — backend HTTP port (default 4000)
#    CLIENT_ID     — OpenEMR OAuth2 client id
#    CLIENT_SECRET — OpenEMR OAuth2 client secret
```

> The frontend URL is currently hard-coded in `constants.mjs` (`FRONTEND_URL`) and the
> backend redirect URI in the same file (`BACKEND_REDIRECT_URI`). Update both if you
> point at a different environment.

## Run locally (development)

```bash
npm run dev
```

This runs `nodemon` with `--env-file=.env`, so it auto-reloads on file changes and
loads environment variables from `.env` automatically. The server listens on
`http://localhost:4000`.

### Quick smoke test

```bash
# Kick off the OAuth flow (should 302 to OpenEMR)
curl -i http://localhost:4000/signin

# After completing login in a browser, check the session
curl -i --cookie "access_token=..." http://localhost:4000/apis/check-auth

# Proxy a FHIR request
curl -i --cookie "access_token=..." http://localhost:4000/apis/fhir/Patient
```

## Build for production

```bash
npm run build
```

This runs `esbuild`, which bundles `server.mjs` and all of its imports
(`auth.router.mjs`, `fhir.router.mjs`, `constants.mjs`) into a single self-contained
ESM file:

```
dist/server.js   # ~110 KB, no external module imports for your code
```

Then run the bundle:

```bash
# .env is NOT auto-loaded by plain `node` — pass env vars another way:
node --env-file=.env dist/server.js
# or, in production, inject env vars via your process manager / container / platform.
```

The server listens on `process.env.PORT` (default `4000`).

## Routes

| Method | Path                  | Handler          | Purpose                                          |
| ------ | --------------------- | ---------------- | ------------------------------------------------ |
| GET    | `/signin`             | `singIn`         | Start the OAuth2 flow                            |
| GET    | `/signin/callback`    | `signInCallback` | OAuth2 redirect URI; exchanges code for tokens   |
| GET    | `/apis/check-auth`    | `checkAuth`      | Introspect the current `access_token` cookie     |
| ALL    | `/apis/fhir/*`        | `fhirProxy`      | Catch-all FHIR proxy to OpenEMR                  |

## Notes & caveats

- **CORS** is configured only for `/apis/*` and allows the frontend origin
  (`FRONTEND_URL`) with `credentials: true` so cookies flow back and forth.
- **Cookies** are `HttpOnly`, `SameSite=Lax`, and `secure: false` for local dev over
  HTTP. Flip `secure` to `true` (and serve over HTTPS) before any non-local deployment.
- **`singer.mjs`** is a standalone JWT-signing helper that uses `priv-key.pem`. It is
  not mounted as a route — invoke it directly with `node singer.mjs` when you need to
  produce signed tokens.
- The `singIn` export name in `auth.router.mjs` is a known typo kept for consistency
  with the import in `server.mjs`.