#!/usr/bin/env bash
#
# Mint a short-lived (1 hour) GitHub App installation token for AI agents.
#
# The token belongs to the `abren-one-agent` GitHub App, which is deliberately
# NOT a ruleset bypass actor. Anything it does is therefore subject to the same
# rules as any other contributor on `main`: pull request required, required
# status checks must pass, force-push and branch deletion are blocked.
#
# Required env vars:
#   GH_APP_ID             GitHub App ID (Abren-Systems/abren-one-agent => 6248473)
#   GH_APP_PRIVATE_KEY    Path to the App's private key (.pem)
#
# Optional env vars:
#   GH_APP_REPO             owner/repo used to resolve the installation
#                           (default: Abren-Systems/abren-one)
#   GH_APP_INSTALLATION_ID  Provide directly to skip the lookup
#
# Usage:
#   scripts/agent-token.sh                       # print the token
#   eval "$(scripts/agent-token.sh --export)"    # export GH_TOKEN in this shell
#
set -euo pipefail

: "${GH_APP_ID:?set GH_APP_ID (the GitHub App ID)}"
: "${GH_APP_PRIVATE_KEY:?set GH_APP_PRIVATE_KEY (path to the .pem private key)}"
REPO="${GH_APP_REPO:-Abren-Systems/abren-one}"

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

mint_jwt() {
  local now iat exp header payload
  now=$(date +%s)
  iat=$((now - 60))   # 60s in the past to tolerate clock skew
  exp=$((now + 540))  # must stay under GitHub's 10-minute ceiling
  header=$(printf '{"alg":"RS256","typ":"JWT"}' | b64url)
  payload=$(printf '{"iat":%s,"exp":%s,"iss":"%s"}' "$iat" "$exp" "$GH_APP_ID" | b64url)
  printf '%s.%s.%s' "$header" "$payload" \
    "$(printf '%s.%s' "$header" "$payload" | openssl dgst -sha256 -sign "$GH_APP_PRIVATE_KEY" | b64url)"
}

gh_app_api() {
  curl -sS -H "Authorization: Bearer $1" -H "Accept: application/vnd.github+json" "${@:2}"
}

JWT="$(mint_jwt)"

INSTALL_ID="${GH_APP_INSTALLATION_ID:-}"
if [ -z "$INSTALL_ID" ]; then
  INSTALL_ID="$(gh_app_api "$JWT" "https://api.github.com/repos/$REPO/installation" | jq -r '.id')"
fi
if [ -z "$INSTALL_ID" ] || [ "$INSTALL_ID" = "null" ]; then
  echo "No installation found for $REPO. Install the App on that repository first." >&2
  exit 1
fi

TOKEN="$(gh_app_api "$JWT" -X POST \
  "https://api.github.com/app/installations/$INSTALL_ID/access_tokens" | jq -r '.token')"
if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
  echo "Failed to mint an installation token." >&2
  exit 1
fi

if [ "${1:-}" = "--export" ]; then
  printf 'export GH_TOKEN=%q\n' "$TOKEN"
else
  printf '%s\n' "$TOKEN"
fi
