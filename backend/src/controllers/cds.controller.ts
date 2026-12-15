/**
 * CDS Hooks router.
 *
 * Implements the three endpoints Epic calls when our service is registered:
 *
 *   GET  /cds-services
 *     → Service discovery. Returns the catalog of hooks this service
 *       supports, the prefetch templates, and the feedback endpoint URL.
 *
 *   POST /cds-services/{id}
 *     → Hook handler. Receives the hook context (patient, user, draft
 *       order, prefetched data), runs our logic, and returns a
 *       `cards` array.
 *
 *   POST /cds-services/{id}/feedback
 *     → Feedback handler. Epic POSTs here after the clinician acts on
 *       a card (accepted, dismissed, etc.). We just log for analytics.
 *
 * Reference: https://cds-hooks.org/specification/1.1/
 */

import { Hono } from "hono";
import { getRequestLogger } from "../http-logger.js";
import { childLogger } from "../logger.js";
import { SERVICE_ID } from "../cds/prefetch.mjs";

import cdsService from "../services/cds.service.js";

const log = childLogger("cds.router");

// CDS Hooks endpoints are called by the EHR (Epic) and the public
// sandbox. Both are browser-facing for the sandbox, and Epic may invoke
// the service from a browser context. Per the CDS Hooks spec, the service
// must respond to CORS preflight from the originating origin.
//
// In dev: allow the public CDS sandbox (`sandbox.cds-hooks.org`) plus
// localhost for browser-based testing. In prod: only the Epic origin(s)
// your customer is on.

const cds = new Hono();

/**
 * CDS Hooks service discovery endpoint. Epic/EHR calls this to get the
 * catalog of hooks this service supports, the prefetch templates, and the
 * feedback endpoint URL.
 */

cds.get("/cds-services", (c) => {
  const { res, status } = cdsService.getCDSCatalog();
  return c.json(res, status);
});

/**
 * CDS Hooks service endpoint. Epic/EHR calls this when a hook is triggered.
 */
cds.post("/cds-services/:id", async (c) => {
  const reqLog = getRequestLogger(c);
  const id = c.req.param("id");
  if (id !== SERVICE_ID) {
    reqLog.warn({ serviceId: id }, "unknown service id");
    return c.json({ error: `Unknown service id: ${id}` }, 404);
  }

  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    reqLog.warn("invalid hook payload");
    return c.json({ error: "Invalid hook payload" }, 400);
  }

  const { res, status } = await cdsService.getCDSCard(body, reqLog);
  console.log("res ", res, "status", status);
  return c.json(res, status);
});


/**
 * CDS Hooks feedback endpoint.
 */
cds.post("/cds-services/:id/feedback", async (c) => {
  const id = c.req.param("id");
  if (id !== SERVICE_ID) {
    return c.json({ error: `Unknown service id: ${id}` }, 404);
  }

  const body = await c.req.json().catch(() => null);
  // CDS Hooks feedback spec allows arbitrary fields. We log for analytics.
  getRequestLogger(c).info({ feedback: body }, "feedback received");
  return c.json({ status: "ok" });
});

export default cds;
