// UltraMassive site assistant: a small HTTP service that holds the system prompt and the
// Claude API credential, so neither ever reaches the browser.
import http from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { loadConfig } from "./lib/config.mjs";
import { loadPromptText } from "./lib/prompt.mjs";
import { RateLimiter } from "./lib/ratelimit.mjs";
import { createHandler } from "./lib/handler.mjs";

const config = loadConfig();
// Credentials come from the environment (ANTHROPIC_API_KEY, set as a Secret Manager secret on Cloud Run).
const client = new Anthropic({ timeout: 120_000 });
const handler = createHandler({
  client,
  config,
  promptText: loadPromptText(),
  limiter: new RateLimiter(config.limits),
});

http
  .createServer((req, res) => {
    handler(req, res).catch((e) => {
      console.error(JSON.stringify({ event: "unhandled", message: String(e?.message || e) }));
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
      res.end('{"error":"internal"}');
    });
  })
  .listen(config.port, () => {
    console.log(
      JSON.stringify({
        event: "listening",
        port: config.port,
        model: config.model,
        effort: config.effort,
        origins: config.allowedOrigins,
        ephemeralSecret: config.ephemeralSecret,
      }),
    );
  });
