// Request validation and a screen for secrets or personal data pasted into the chat.

export const LIMITS = {
  maxMessageChars: 2000,
  maxMessages: 24, // 12 exchanges
  maxTotalChars: 40000,
  maxBodyBytes: 96 * 1024,
};

export class ValidationError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// Returns the cleaned message list, or throws ValidationError.
export function validateMessages(messages, limits = LIMITS) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ValidationError("bad_request", "messages must be a non-empty array");
  }
  if (messages.length > limits.maxMessages) {
    throw new ValidationError(
      "conversation_too_long",
      "This conversation has reached its length limit. Start a new one to continue.",
    );
  }
  let total = 0;
  const out = messages.map((m, i) => {
    if (!m || typeof m !== "object") throw new ValidationError("bad_request", `message ${i} is not an object`);
    const role = m.role;
    const expected = i % 2 === 0 ? "user" : "assistant";
    if (role !== expected) throw new ValidationError("bad_request", `message ${i} must have role ${expected}`);
    if (typeof m.content !== "string") throw new ValidationError("bad_request", `message ${i} content must be a string`);
    const content = m.content.replace(/\u0000/g, "");
    if (role === "user" && content.trim().length === 0) {
      throw new ValidationError("bad_request", "Empty message");
    }
    if (role === "user" && content.length > limits.maxMessageChars) {
      throw new ValidationError(
        "message_too_long",
        `Please keep each message under ${limits.maxMessageChars} characters.`,
      );
    }
    total += content.length;
    return { role, content };
  });
  if (out[out.length - 1].role !== "user") {
    throw new ValidationError("bad_request", "the last message must be from the user");
  }
  if (total > limits.maxTotalChars) {
    throw new ValidationError(
      "conversation_too_long",
      "This conversation has reached its length limit. Start a new one to continue.",
    );
  }
  return out;
}

const SECRET_PATTERNS = [
  { kind: "an Anthropic API key", re: /\bsk-ant-[A-Za-z0-9_-]{10,}/ },
  { kind: "an API key", re: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}/ },
  { kind: "an AWS access key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: "a Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { kind: "a GitHub token", re: /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}/ },
  { kind: "a Slack token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { kind: "a private key", re: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/ },
  { kind: "a JSON web token", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { kind: "a password", re: /\b(?:password|passwd|pwd|secret|api[_-]?key|token)\s*[:=]\s*\S{6,}/i },
  { kind: "a US Social Security number", re: /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/ },
];

function luhnOk(digits) {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

// Returns a short description of what was found, or null.
export function findSensitive(text) {
  for (const p of SECRET_PATTERNS) if (p.re.test(text)) return p.kind;
  const cards = text.match(/\b(?:\d[ -]?){13,19}\b/g) || [];
  for (const c of cards) {
    const digits = c.replace(/[ -]/g, "");
    if (digits.length >= 13 && digits.length <= 19 && luhnOk(digits)) return "a payment card number";
  }
  return null;
}
