#!/usr/bin/env bash
# Assemble the MVP and the existing editor and survey routes for Amplify Hosting.
set -euo pipefail
cd "$(dirname "$0")/.."

APP_ID="${1:?Pass the Amplify app ID as the first argument}"
BRANCH="${2:?Pass the Amplify branch name as the second argument}"

npm run build
(
  cd legacy
  npx --no-install ampx generate outputs --branch "$BRANCH" --app-id "$APP_ID"
  npm run build
)

# The Next export keeps route data alongside each page and shared bundles under _next.
cp -R legacy/out/admin legacy/out/survey legacy/out/_next legacy/out/icon.svg dist/
