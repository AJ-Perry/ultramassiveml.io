// Builds the system prompt from the two Markdown files beside it.
// The prompt and the facts sheet are read once at startup and never change per request,
// so the whole system block is a stable prefix for prompt caching.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));

export function loadPromptText(dir = path.join(here, "..")) {
  const prompt = readFileSync(path.join(dir, "system-prompt.md"), "utf8").trim();
  const facts = readFileSync(path.join(dir, "facts.md"), "utf8").trim();
  return { prompt, facts };
}

export function buildSystem({ prompt, facts }) {
  return [
    { type: "text", text: prompt },
    {
      type: "text",
      text: `<public_facts>\n${facts}\n</public_facts>`,
      // Cache breakpoint after the last stable block.
      cache_control: { type: "ephemeral" },
    },
  ];
}
