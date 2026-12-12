#!/usr/bin/env bash
set -euo pipefail

if ! command -v supabase >/dev/null 2>&1; then
  echo "Supabase CLI is required. Install it before deploying." >&2
  exit 1
fi

if [[ -z "${TIKORA_SUPABASE_PROJECT_REF:-}" ]]; then
  echo "Set TIKORA_SUPABASE_PROJECT_REF to the dedicated TIKORA project ref." >&2
  exit 1
fi

if [[ "${TIKORA_SUPABASE_PROJECT_REF}" == *minglora* ]]; then
  echo "Refusing to deploy TIKORA functions to a Minglora project." >&2
  exit 1
fi

supabase link --project-ref "$TIKORA_SUPABASE_PROJECT_REF"
supabase functions deploy live-session-start
supabase functions deploy livekit-token
supabase functions deploy live-session-end

echo "TIKORA LIVE Edge Functions deployed. Confirm LIVE secrets are set in Supabase."
