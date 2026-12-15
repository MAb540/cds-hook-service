/**
 * HTTP request logging middleware.
 *
 * Wraps every request in a child logger tagged with `reqId` + method +
 * path, logs the request line on entry, and logs the response line
 * (status + durationMs) on completion. Handlers downstream can pull
 * the per-request logger with `getRequestLogger(c)` so their log lines
 * automatically include the same `reqId` for correlation.
 *
 * Skips logging for the JWKS endpoint (Epic fetches it on every token
 * refresh — would flood the log with no clinical value) and for any
 * path under `/.well-known/`.
 *
 * Usage:
 *   app.use("*", httpLogger());
 */

import { childLogger } from "./logger.js";

const SKIP_PREFIXES = ["/.well-known/"];

/**
 * Attach a per-request logger to the Hono context. Stored under the key
 * `logger` so handlers can read it with `c.get("logger")`.
 */
export const HTTP_LOGGER_KEY = "logger";

/**
 * Generate a short, log-friendly request id. Not cryptographic — just
 * enough to grep for in a JSON log stream.
 */
const newReqId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/**
 * Extract the real client IP from common proxy headers, falling back to
 * the raw remote address.
 */
const clientIp = (c: any) =>
  c.req.header("x-forwarded-for")?.split(",")[0].trim() ||
  c.req.header("x-real-ip") ||
  "unknown";

/**
 * Returns true if the request path should be excluded from request logging.
 */
const shouldSkip = (path: string) =>
  SKIP_PREFIXES.some((p) => path === p || path.startsWith(p));

/**
 * Hono middleware that logs every request/response via pino. Returns a
 * middleware function suitable for `app.use(...)`.
 */
export const httpLogger = () => async (c: any, next: any) => {
  if (shouldSkip(c.req.path)) {
    return next();
  }

  const reqId = newReqId();
  const startedAt = Date.now();
  const log = childLogger("http").child({
    reqId,
    method: c.req.method,
    path: c.req.path,
    ip: clientIp(c),
    userAgent: c.req.header("user-agent") || "unknown",
  });

  c.set(HTTP_LOGGER_KEY, log);

  log.info(
    {
      contentLength: c.req.header("content-length"),
    },
    "request.received",
  );

  let status = 0;
  let error : Error | undefined = undefined;
  try {
    await next();
    status = c.res?.status ?? 0;
  } catch (err: unknown) {
    status = 500;
    error = err as Error;
  }

  const durationMs = Date.now() - startedAt;

  if (error) {
    log.error(
      { status, durationMs, err: String(error), stack: error?.stack },
      "request.error",
    );
    throw error;
  }

  // Log level scales with status class so 5xx stands out without manual
  // tuning.
  const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";

  log[level](
    {
      status,
      durationMs,
      bytes: c.res?.headers.get("content-length") || undefined,
    },
    "request.completed",
  );
};

/**
 * Pull the per-request logger off the context. Falls back to the shared
 * `http` child logger if the middleware wasn't applied (e.g. inside
 * a unit test that calls a handler directly).
 */
export const getRequestLogger = (c: any) => c.get(HTTP_LOGGER_KEY) ?? childLogger("http");
