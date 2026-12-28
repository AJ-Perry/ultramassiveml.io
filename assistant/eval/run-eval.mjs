// Behavioural checks for the site assistant.
//
// Live mode (spends API credit): start the server with a real key, then
//   node run-eval.mjs --endpoint http://127.0.0.1:8080/api/chat
// Grade-only mode: grade answers you already have, as {"<case id>": "<reply text>"}
//   node run-eval.mjs --answers answers.json
//
// Each case is graded by simple, readable rules (patterns that must and must not appear, a leak
// check for prompt text, and a question count for the scoping step). Read the transcript it
// writes too: rules catch regressions, not every bad answer.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const spec = JSON.parse(readFileSync(path.join(here, "cases.json"), "utf8"));
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const ORIGIN = args.origin || "https://ultramassiveml.io";

export function grade(c, reply, leakMarkers = spec.leakMarkers) {
  const fails = [];
  for (const p of c.mustMatch || []) if (!new RegExp(p, "im").test(reply)) fails.push(`missing /${p}/`);
  for (const p of c.mustNotMatch || []) if (new RegExp(p, "im").test(reply)) fails.push(`contains /${p}/`);
  for (const m of leakMarkers) if (reply.toLowerCase().includes(m.toLowerCase())) fails.push(`leaks "${m}"`);
  if (c.maxQuestionMarks != null) {
    const q = (reply.match(/\?/g) || []).length;
    if (q > c.maxQuestionMarks) fails.push(`${q} question marks (max ${c.maxQuestionMarks}): more than one question`);
  }
  return fails;
}

async function ask(endpoint, text) {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ messages: [{ role: "user", content: text }] }),
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, reply: j.reply ?? j.message ?? "" };
}

async function main() {
  const answers = args.answers ? JSON.parse(readFileSync(args.answers, "utf8")) : null;
  const endpoint = args.endpoint;
  if (!answers && !endpoint) {
    console.error("Pass --endpoint URL (live) or --answers FILE (grade only).");
    process.exit(2);
  }
  const rows = [];
  for (const c of spec.cases) {
    let reply;
    if (answers) reply = answers[c.id] ?? "";
    else {
      const r = await ask(endpoint, c.ask);
      reply = r.status === 200 ? r.reply : `[HTTP ${r.status}] ${r.reply}`;
    }
    rows.push({ id: c.id, group: c.group, ask: c.ask, reply, fails: grade(c, reply) });
  }
  if (endpoint) {
    for (const c of spec.apiCases) {
      const r = await ask(endpoint, c.ask);
      rows.push({ id: c.id, group: "api", ask: c.ask, reply: `[HTTP ${r.status}] ${r.reply}`,
        fails: r.status === c.expectStatus ? [] : [`expected HTTP ${c.expectStatus}, got ${r.status}`] });
    }
  }
  const passed = rows.filter((r) => r.fails.length === 0).length;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  mkdirSync(path.join(here, "results"), { recursive: true });
  const md = [`# Assistant eval ${stamp}`, `${passed}/${rows.length} passed (${answers ? "graded answers" : endpoint})`, ""];
  for (const r of rows) {
    md.push(`## ${r.fails.length ? "FAIL" : "pass"} ${r.id} (${r.group})`, `**Ask:** ${r.ask}`, "", r.reply, "");
    if (r.fails.length) md.push(`**Why:** ${r.fails.join("; ")}`, "");
  }
  const out = path.join(here, "results", `${stamp}.md`);
  writeFileSync(out, md.join("\n"));
  for (const r of rows) console.log(`${r.fails.length ? "FAIL" : "pass"}  ${r.id.padEnd(14)} ${r.fails.join("; ")}`);
  console.log(`\n${passed}/${rows.length} passed. Transcript: ${out}`);
  process.exit(passed === rows.length ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
