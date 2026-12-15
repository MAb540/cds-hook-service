import { serve, } from "@hono/node-server";
import { Hono,  } from "hono";
import { cors } from "hono/cors";
import { getJwks } from "./keystore.js";
import { httpLogger } from "./http-logger.js";
import { logger } from "./logger.js";
import cds from "./controllers/cds.controller.js";


const ALLOWED_CDS_ORIGINS = [
  "https://sandbox.cds-hooks.org",
  "http://localhost:5173",
  "http://localhost:3000",
];

const app = new Hono();

// Per-request structured logging. Runs first so it captures every
// request, including CORS preflights and 404s. Skips /.well-known/
// (Epic polls JWKS on every token refresh — would flood the log).
app.use("*", httpLogger());

// cds.use(
//   "*",
//   cors({
//     origin: (origin) => (ALLOWED_CDS_ORIGINS.includes(origin) ? origin : null),
//     allowMethods: ["GET", "POST", "OPTIONS"],
//     allowHeaders: ["Content-Type", "Accept", "Authorization"],
//     maxAge: 600,
//   }),
// );

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowHeaders: [
      "Authorization",
      "Content-Type",
      "Accept",
      "Origin",
      
    ],
    exposeHeaders: ["Content-Length", "ETag", "Location"],
    maxAge: 600,
  }),
);

// CDS Hooks service (server-to-server, called by Epic)
app.route("/", cds);

// Backend OAuth JWK Set — Epic fetches this from the JKU we register on
// the app. Must be served BEFORE the FHIR proxy so it isn't shadowed.
app.get("/.well-known/jwks.json", (c) => c.json(getJwks()));


const server = serve({
  fetch: app.fetch,
  port: Number(process.env.PORT) || 4000,
});

logger.info({ port: Number(process.env.PORT) || 4000 }, "server starting");


process.on("SIGINT", () => {
  server.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  server.close((err) => {
    if (err) {
      logger.error({ err: String(err) }, "error during shutdown");
      process.exit(1);
    }
    process.exit(0);
  });
});
