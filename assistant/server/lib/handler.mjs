// HTTP handler for the site assistant. One route does the work: POST /api/chat.
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { buildSystem } from "./prompt.mjs";
import { LIMITS, ValidationError, findSensitive, validateMessages } from "./validate.mjs";
import { signTranscript, verifyTranscript } from "./session.mjs";

export const REFUSAL_REPLY =
  "I can't help with that one. I can answer questions about UltraMassive, AperX and A.R.E. v5.1, " +
  "or build a Deployment Profile for your stack.";

// House style for UltraMassive copy: no em dashes or en dashes.
export function houseStyle(text) {
  return text.replace(/\s*\u2014\s*/g, ", ").replace(/\u2013/g, "-");
}

export const CUT_SHORT_NOTE = "\n\n(My reply was cut short. Ask me to continue.)";

function clientKey(req) {
  // Cloud Run puts the caller first in X-Forwarded-For.
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length) return xff.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

function send(res, status, body, extraHeaders = {}) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(json);
}

function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new ValidationError("too_large", "Request too large."));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function createHandler({ client, config, promptText, limiter, log = (o) => console.log(JSON.stringify(o)) }) {
  const system = buildSystem(promptText);
  const allowed = new Set(config.allowedOrigins);

  function corsHeaders(origin) {
    if (!origin || !allowed.has(origin)) return {};
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "3600",
      Vary: "Origin",
    };
  }

  return async function handler(req, res) {
    const requestId = randomUUID();
    const url = new URL(req.url, "http://localhost");
    const origin = req.headers.origin;
    const cors = corsHeaders(origin);

    if (req.method === "GET" && url.pathname === "/healthz") return send(res, 200, { ok: true });
    if (url.pathname !== "/api/chat") return send(res, 404, { error: "not_found" });

    if (req.method === "OPTIONS") {
      if (!cors["Access-Control-Allow-Origin"]) return send(res, 403, { error: "origin_not_allowed" });
      res.writeHead(204, cors);
      return res.end();
    }
    if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" }, cors);
    if (!config.allowNoOrigin && !cors["Access-Control-Allow-Origin"]) {
      return send(res, 403, { error: "origin_not_allowed" });
    }

    const limited = limiter.check(clientKey(req));
    if (limited) {
      log({ requestId, event: "rate_limited", scope: limited });
      return send(
        res,
        429,
        {
          error: "rate_limited",
          message:
            limited === "global"
              ? "The assistant is at today's capacity. Please email contact@ultramassiveml.io."
              : "You've sent a lot of messages in a short time. Please wait a few minutes.",
        },
        cors,
      );
    }

    let body;
    try {
      const raw = await readBody(req, LIMITS.maxBodyBytes);
      body = JSON.parse(raw);
    } catch (e) {
      return send(res, e instanceof ValidationError ? 413 : 400, { error: "bad_request" }, cors);
    }

    let messages;
    try {
      messages = validateMessages(body?.messages);
    } catch (e) {
      if (e instanceof ValidationError) return send(res, 400, { error: e.code, message: e.message }, cors);
      throw e;
    }

    const prior = messages.slice(0, -1);
    if (!verifyTranscript(config.sessionSecret, prior, body.token)) {
      log({ requestId, event: "bad_transcript", turns: messages.length });
      return send(
        res,
        409,
        { error: "conversation_expired", message: "This conversation expired. Please start a new one." },
        cors,
      );
    }

    const latest = messages[messages.length - 1].content;
    const found = findSensitive(latest);
    if (found) {
      log({ requestId, event: "sensitive_blocked", kind: found });
      return send(
        res,
        422,
        {
          error: "sensitive_content",
          message:
            `Your message looks like it contains ${found}. I didn't send it anywhere. ` +
            "Please don't share credentials, keys or personal data here, and rotate that credential if it's real.",
        },
        cors,
      );
    }

    try {
      const response = await client.beta.messages.create({
        model: config.model,
        max_tokens: config.maxTokens,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: config.effort },
        system,
        messages,
      });

      let reply = response.content
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("")
        .trim();

      reply = houseStyle(reply);
      if (response.stop_reason === "refusal") reply = REFUSAL_REPLY;
      else if (response.stop_reason === "max_tokens") reply = (reply || "") + CUT_SHORT_NOTE;
      if (!reply) reply = REFUSAL_REPLY;

      const transcript = [...messages, { role: "assistant", content: reply }];
      log({
        requestId,
        event: "reply",
        turns: transcript.length,
        model: response.model,
        stop: response.stop_reason,
        in: response.usage?.input_tokens,
        cacheRead: response.usage?.cache_read_input_tokens,
        out: response.usage?.output_tokens,
      });
      return send(res, 200, { reply, token: signTranscript(config.sessionSecret, transcript) }, cors);
    } catch (e) {
      let status = 502;
      let message = "The assistant couldn't answer just now. Please try again in a minute.";
      if (e instanceof Anthropic.RateLimitError) {
        status = 503;
        message = "The assistant is busy. Please try again in a minute.";
      } else if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
        status = 503;
        message = "The assistant is offline right now. Please email contact@ultramassiveml.io.";
      }
      log({ requestId, event: "upstream_error", status: e?.status, name: e?.constructor?.name });
      return send(res, status, { error: "upstream_error", message }, cors);
    }
  };
}
