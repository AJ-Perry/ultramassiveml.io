import { randomBytes } from "node:crypto";

export const DEFAULT_ORIGINS = [
  "https://ultramassiveml.io",
  "https://www.ultramassiveml.io",
  "https://ultramassive.ml",
  "https://www.ultramassive.ml",
  "https://aperx.ultramassiveml.io",
];

export function loadConfig(env = process.env) {
  const effort = env.ASSISTANT_EFFORT || "medium";
  if (!["low", "medium", "high", "xhigh", "max"].includes(effort)) throw new Error(`bad ASSISTANT_EFFORT ${effort}`);
  let sessionSecret = env.SESSION_SECRET;
  let ephemeralSecret = false;
  if (!sessionSecret) {
    // Fine for one instance. With more than one, set SESSION_SECRET so tokens verify everywhere.
    sessionSecret = randomBytes(32).toString("base64url");
    ephemeralSecret = true;
  }
  return {
    port: Number(env.PORT || 8080),
    model: env.ASSISTANT_MODEL || "claude-opus-5-6",
    effort,
    maxTokens: Number(env.ASSISTANT_MAX_TOKENS || 8000),
    allowedOrigins: env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean) : DEFAULT_ORIGINS,
    allowNoOrigin: env.ALLOW_NO_ORIGIN === "1",
    sessionSecret,
    ephemeralSecret,
    limits: {
      perWindow: Number(env.RATE_PER_10_MIN || 20),
      perDay: Number(env.RATE_PER_DAY || 100),
      globalPerDay: Number(env.GLOBAL_DAILY_CAP || 2000),
    },
  };
}
