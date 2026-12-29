#!/usr/bin/env bash
# Deploys the UltraMassive site assistant to Google Cloud Run.
# Run it in Google Cloud Shell (or anywhere gcloud is signed in), from this folder:
#   ./deploy.sh
# It asks for your Claude API key once, with typing hidden, and stores it in Secret Manager.
# Running it again redeploys the code and keeps the stored secrets.
set -euo pipefail
cd "$(dirname "$0")"

PROJECT="${PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"
REGION="${REGION:-us-central1}"
SERVICE="${SERVICE:-um-assistant}"
KEY_SECRET=um-assistant-anthropic-key
SESSION_SECRET_NAME=um-assistant-session

if [ -z "$PROJECT" ]; then
  echo "No Google Cloud project is set. Run: gcloud config set project YOUR_PROJECT_ID, then run this again."
  exit 1
fi
echo "Project: $PROJECT   Region: $REGION   Service: $SERVICE"

echo "Turning on the Cloud Run, Cloud Build, Artifact Registry and Secret Manager APIs (once per project)..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com --project "$PROJECT"

if ! gcloud secrets describe "$KEY_SECRET" --project "$PROJECT" >/dev/null 2>&1; then
  echo "Create a key at https://platform.claude.com (API keys), then paste it here. Nothing shows while you paste."
  read -rsp "Claude API key: " ANTHROPIC_KEY_INPUT; echo
  if [ -z "$ANTHROPIC_KEY_INPUT" ]; then echo "No key entered."; exit 1; fi
  printf '%s' "$ANTHROPIC_KEY_INPUT" | gcloud secrets create "$KEY_SECRET" --data-file=- --project "$PROJECT" >/dev/null
  unset ANTHROPIC_KEY_INPUT
  echo "Stored the key in Secret Manager as $KEY_SECRET."
else
  echo "Using the key already stored as $KEY_SECRET. To replace it: gcloud secrets versions add $KEY_SECRET --data-file=-"
fi

if ! gcloud secrets describe "$SESSION_SECRET_NAME" --project "$PROJECT" >/dev/null 2>&1; then
  openssl rand -base64 32 | tr -d '\n' | gcloud secrets create "$SESSION_SECRET_NAME" --data-file=- --project "$PROJECT" >/dev/null
  echo "Created the conversation signing secret $SESSION_SECRET_NAME."
fi

PROJECT_NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
RUNTIME_SA="${RUNTIME_SA:-${PROJECT_NUMBER}-compute@developer.gserviceaccount.com}"
for s in "$KEY_SECRET" "$SESSION_SECRET_NAME"; do
  gcloud secrets add-iam-policy-binding "$s" --project "$PROJECT" \
    --member="serviceAccount:$RUNTIME_SA" --role=roles/secretmanager.secretAccessor >/dev/null
done

echo "Building and deploying (a few minutes the first time)..."
gcloud run deploy "$SERVICE" --source . --region "$REGION" --project "$PROJECT" \
  --allow-unauthenticated --max-instances 3 --memory 512Mi --timeout 120 \
  --service-account "$RUNTIME_SA" \
  --set-secrets "ANTHROPIC_API_KEY=${KEY_SECRET}:latest,SESSION_SECRET=${SESSION_SECRET_NAME}:latest"

URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --project "$PROJECT" --format='value(status.url)')"
echo
echo "Health check:"
curl -fsS "$URL/healthz"; echo
echo "One live question (uses a little API credit):"
curl -sS -X POST "$URL/api/chat" -H 'Origin: https://ultramassiveml.io' -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"In two sentences, what is AperX?"}]}' | head -c 800; echo
echo
read -rp "Run the 16-question check now? It uses a little more credit. [y/N] " RUN_EVAL || true
if [ "${RUN_EVAL:-}" = "y" ] || [ "${RUN_EVAL:-}" = "Y" ]; then
  node ../eval/run-eval.mjs --endpoint "$URL/api/chat" || true
fi
echo
echo "Service address: $URL"
echo "Send this address back in the chat, and the assistant page will be pointed at it."
