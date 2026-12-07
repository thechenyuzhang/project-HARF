#!/usr/bin/env bash
# Assemble the MVP and the existing editor and survey routes for Amplify Hosting.
set -euo pipefail
cd "$(dirname "$0")/.."

APP_ID="${1:?Pass the Amplify app ID as the first argument}"
BRANCH="${2:?Pass the Amplify branch name as the second argument}"

(
  cd legacy
  npx --no-install ampx generate outputs --branch "$BRANCH" --app-id "$APP_ID"
)
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
const { auth, data, storage } = JSON.parse(readFileSync('legacy/amplify_outputs.json', 'utf8'));
if (!auth?.identity_pool_id || !data?.url || !data?.model_introspection?.models?.Excerpt || !storage?.bucket_name) {
  throw new Error('The selected Amplify branch is missing its HARF guest, archive, or upload configuration.');
}
JS
npm run build
npm --prefix legacy run build

# The Next export keeps route data alongside each page and shared bundles under _next.
cp -R legacy/out/admin legacy/out/survey legacy/out/_next legacy/out/icon.svg dist/
