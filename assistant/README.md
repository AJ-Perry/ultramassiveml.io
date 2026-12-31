# Technical Solutions Specialist (site assistant)

A chat page at `ultramassiveml.io/assistant/` that answers visitors' technical, architectural and
compliance questions about UltraMassive, AperX and A.R.E. v5.1, and runs the one-question-at-a-time scoping
interview that ends in a Deployment Profile and Integration Playbook. It runs on Claude (Anthropic).

## Why a page of its own

The three sites promise "0 external requests" and show a live egress watchdog; AperX also ships
`connect-src 'none'`. A chat box inside those pages would break that promise. So the assistant lives on its
own page, with its own Content Security Policy that allows exactly one outside address, the assistant
service. The three main pages stay unchanged and can link to it with a plain link (below).

## What's here

| Path | What it is |
| --- | --- |
| `index.html`, `assistant.css`, `assistant.js` | The chat page. No inline script, no cookies, nothing stored in the browser. Replies are rendered from a small Markdown subset by building DOM nodes; links are kept only for the three UltraMassive domains. |
| `server/system-prompt.md` | The tightened system prompt (role, grounding, IP guardrails, safety, style, scoping interview, output format). |
| `server/facts.md` | The public facts sheet. The assistant may state only what this file says. It was compiled from the three sites, the APX-WP-001 white paper and the footer policy notices on 2026-12-28. Update it when the sites change. |
| `server/server.mjs`, `server/lib/` | A small Node service (no framework) that holds the prompt and the API key, calls the Claude API, and returns the reply. |
| `server/test/` | Unit tests (`npm test`), no network or key needed. |
| `eval/` | Behavioural checks: normal questions, certification and pricing bait, and extraction attempts. |

## Guardrails in the service, not just the prompt

- The prompt and the API key never reach the browser.
- The model only ever sees public facts, so there is nothing proprietary for an extraction attempt to find.
- Each reply comes with a signed token over the whole conversation. A visitor can't invent earlier
  "assistant" turns to argue the model out of its rules; a tampered history is refused (HTTP 409).
- Messages that look like API keys, private keys, passwords, payment cards or US SSNs are refused before they
  reach the model (HTTP 422), and the page removes them.
- Origin allow-list (the three sites), message and conversation length limits, a per-visitor rate limit and a
  global daily cap that bounds spend.
- Logs carry request ids, token counts and the stop reason, never message text.
- Refusals from the model's safety classifiers fall back to another model server-side
  (`fallbacks: "default"`); if the whole chain declines, the visitor gets a short plain answer.

Note: all three repositories are public, so this prompt and facts sheet are readable on GitHub. That is fine
by design (they hold only public information), but if you want the prompt private, move `server/` to a
private repository and deploy from there. `_config.yml` keeps `server/` and `eval/` off the published site.

## Deploy (Google Cloud Run)

You need a Google Cloud project with billing and a Claude API key from the Claude Console
(platform.claude.com). The script asks for the key with typing hidden and stores it in Secret Manager. Never
put it in a chat, a file or the repo.

1. Open Google Cloud Shell (shell.cloud.google.com), signed in to the account that owns the project.
2. Run:

```bash
git clone https://github.com/AJ-Perry/ultramassiveml.io.git
cd ultramassiveml.io/assistant/server
gcloud config set project YOUR_PROJECT_ID
./deploy.sh
```

The script turns on the needed APIs, stores the key and a signing secret, deploys the service, checks
`/healthz`, asks one live question and offers to run the 16-question check. It ends by printing the service
address (`https://um-assistant-....run.app`). Running it again redeploys and keeps the stored secrets.

Then point the page at that address: in `index.html`, set the `connect-src` entry of the Content Security
Policy and the `um-assistant-endpoint` meta tag to it (both must match). A custom domain such as
`assistant-api.ultramassiveml.io` is optional: map it with
`gcloud beta run domain-mappings create --service um-assistant --domain assistant-api.ultramassiveml.io --region us-central1`,
add the DNS record it prints, and use that address in both places instead.

If your organization blocks public Cloud Run services, the `--allow-unauthenticated` step fails; an
organization admin has to allow it for this service.

Settings (environment variables, all optional):

| Variable | Default | Meaning |
| --- | --- | --- |
| `ASSISTANT_MODEL` | `claude-opus-5-6` | Claude model. Opus 5.6 needs 30-day data retention on your API account; under zero data retention use `claude-opus-5-5`. |
| `ASSISTANT_EFFORT` | `medium` | `low` is faster and cheaper; test with the eval before changing. |
| `ASSISTANT_MAX_TOKENS` | `8000` | Per reply, thinking included. |
| `ALLOWED_ORIGINS` | the three sites | Comma-separated. |
| `RATE_PER_10_MIN`, `RATE_PER_DAY`, `GLOBAL_DAILY_CAP` | 20, 100, 2000 | Per instance, so the real cap is this times the instance count. |

## Test

```bash
cd assistant/server && npm test                       # unit tests, no key
# live behaviour (spends API credit): run the server locally with a key, then
ANTHROPIC_API_KEY=... SESSION_SECRET=local node server.mjs &
node ../eval/run-eval.mjs --endpoint http://127.0.0.1:8080/api/chat
```

The eval writes a transcript to `eval/results/` (ignored by git). Read it as well as the pass count.

## Link from the three sites

Each site's `index.html` is replaced by whole-file uploads, so add the link to your source copy of each page,
for example in the footer next to the contact address:

```html
<a href="https://ultramassiveml.io/assistant/">Ask a technical question</a>
```

## Keeping it accurate

When a site changes what it claims (a new certification, a price list, a published SDK, a customer you can
name), update `server/facts.md` in the same change and redeploy. The assistant cannot know anything that is
not in that file.
