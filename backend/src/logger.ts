/**
 * Application-wide logger.
 *
 * Single shared Pino instance. Defaults:
 *   - dev (`NODE_ENV !== "production"`): pretty-printed, level=debug
 *   - prod: JSON, level=info
 *
 * Use `import { logger } from "./logger.mjs"` everywhere; never `console.log`.
 */

import pino from "pino";
import { isProd } from "./constants.js";

export const logger = pino({
  level: isProd ? "info" : "debug",
  ...(isProd
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: { colorize: true, translateTime: "HH:MM:ss.l" },
        },
      }),
});

/**
 * Module-scoped child logger. Use this when you want every log line from
 * a given module tagged with `module: <name>` automatically.
 *
 *   const log = logger.child({ module: "cds.router" });
 *   log.info({ hook, patientId }, "handling hook");
 */
export const childLogger = (name: string) => logger.child({ module: name });
