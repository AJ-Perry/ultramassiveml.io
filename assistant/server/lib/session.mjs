// Stateless conversation integrity. The server signs each transcript it returns; a later request
// must carry a valid signature over everything except the visitor's new message. This stops a page
// visitor from inventing earlier "assistant" turns to talk the model out of its rules.
import { createHmac, timingSafeEqual } from "node:crypto";

export const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

function mac(secret, ts, messages) {
  return createHmac("sha256", secret)
    .update(String(ts))
    .update("\n")
    .update(JSON.stringify(messages.map((m) => [m.role, m.content])))
    .digest("base64url");
}

export function signTranscript(secret, messages, now = Date.now()) {
  return `${now}.${mac(secret, now, messages)}`;
}

export function verifyTranscript(secret, messages, token, now = Date.now()) {
  if (messages.length === 0) return true;
  if (typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const ts = Number(token.slice(0, dot));
  if (!Number.isFinite(ts) || now - ts > TOKEN_TTL_MS || ts - now > 60_000) return false;
  const expected = Buffer.from(mac(secret, ts, messages));
  const given = Buffer.from(token.slice(dot + 1));
  return expected.length === given.length && timingSafeEqual(expected, given);
}
