import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { URLSearchParams } from "node:url";
import { checkAuth, signInCallback, singIn } from "./auth.router.mjs";
import { fhirProxy } from "./fhir.router.mjs";
import { FRONTEND_URL } from "./constants.mjs";

const app = new Hono();

app.use(
  "/apis/*",
  cors({
    origin: FRONTEND_URL, // Mirror your React dev server port
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowHeaders: [
      "Authorization",
      "Content-Type",
      "Accept",
      "Origin",
      "X-Requested-With",
      "Cache-Control",
      "Prefer", // Crucial for FHIR response formatting requests
      "If-None-Match", // Used by Medplum caching layers
      "If-Match", // Used by Medplum resource version locking,
      "x-medplum",
    ],
    exposeHeaders: ["Content-Length", "ETag", "Location"],
    maxAge: 600,
    credentials: true,
  }),
);

app.get("/signin", singIn);
app.get("/signin/callback", signInCallback);
app.get("/apis/check-auth", checkAuth);

// Catch-all route to proxy everything to OpenEMR
app.all("/apis/fhir/*", fhirProxy);


const server = serve({
  fetch: app.fetch,
  port: process.env.PORT || 4000,
  onListen: ({ hostname, port }) => {
    console.log(`Server listening on http://${hostname}:${port}`);
  },
});

// graceful shutdown
process.on("SIGINT", () => {
  server.close();
  process.exit(0);
});


process.on("SIGTERM", () => {
  server.close((err) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    process.exit(0);
  });
});
