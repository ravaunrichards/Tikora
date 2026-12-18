# Supabase Control Centre

## Purpose

The Supabase Control Centre is mounted inside Tikora Admin Centre and is available only to a Tikora `super_admin`. Its server endpoint is `tikora-supabase-control`, which verifies the caller's Supabase access token and checks the current role in `public.tikora_admins` before every operation.

The endpoint is bound to Tikora project reference `wqakxkumflxptmhwktoz`. The browser never receives a Supabase service-role key or a Supabase Management API token.

## One-time Management API setup

Several project configuration APIs require a Supabase Management API personal access token. The connector used to implement this change cannot create or set Edge Function secrets, so this one-time secret must be added by a project owner:

1. Open [Supabase Access Tokens](https://supabase.com/dashboard/account/tokens). Create a scoped token restricted to the Tikora project and grant only the required permissions for Auth configuration, Storage/Realtime/Postgres configuration, database read queries, Edge Function metadata, secret metadata, API-key metadata, and project advisors, when scoped tokens are available to your account.
2. Scoped personal access tokens are rolling out gradually. A classic personal access token carries broad account-wide access across organizations and projects. Do not use a classic token unless the project owner explicitly accepts that broader scope.
3. Open the Tikora project dashboard → **Project Settings → Edge Functions → Secrets**.
4. Add the name `SUPABASE_MANAGEMENT_API_TOKEN` and paste the token as the value.
5. Return to Tikora → Admin Centre → Supabase Control Centre and select **Refresh**.

Do not put this token in a `VITE_*` variable, a client-side setting, application source, a GitHub commit, an issue, or chat. Rotate or revoke it in Supabase if it is ever exposed. The app does not read the token back.

User-directory and Storage bucket operations use the existing server-side Supabase service credentials. These are never sent to the browser.

## Implemented controls

- Authentication: enable/disable supported email, phone and anonymous sign-in methods, registration, auto-confirm settings, selected password-security options and common external identity providers. Provider secrets can be set but are never returned to the UI or written to the Tikora audit log.
- Auth users: load a page of users, invite by email, confirm an email, and suspend/restore accounts. Super Admin and Admin identities in Tikora are protected. Suspension uses Tikora's existing `admin_set_account_status` lifecycle RPC as well as the Supabase Auth ban.
- Email: inspect and update custom SMTP sender, host, port, username and password; edit the supported Auth email subjects/templates; and inspect/control email auto-confirm.
- Storage: inspect global Storage config, edit the project-wide file size limit and supported feature toggles, and list, create, change visibility for, and delete buckets. Bucket deletion is not recursive; Supabase rejects deletion of a non-empty bucket.
- Database: inspect Postgres configuration and a fixed, read-only catalog inventory containing table/view names and RLS flags. No arbitrary SQL editor is exposed.
- Realtime: inspect current service configuration.
- Edge Functions: inspect deployed function metadata and verify-JWT status.
- Secrets and API keys: show metadata only. Secret values and API key values are never returned.
- Security: inspect Supabase security/performance/health advisors, network-restriction metadata and SSL-enforcement status.

Every mutating action writes an entry to `public.tikora_admin_audit_log`. Audit details include changed field names and resource IDs, never credential values.

## Deliberate boundaries

This is not a clone of every page in the Supabase Dashboard. Some Supabase capabilities are organization-owner/account-level, not project-scoped APIs. Others are destructive or do not have a stable Management API contract suitable for the first release.

The panel therefore links to the official dashboard for actions such as billing, organization membership, project deletion/restore, PITR recovery, database migrations/SQL editing, RLS policy editing, JWT signing-key rotation, email-template editing and some infrastructure controls. Realtime and Postgres configuration are currently presented read-only. Secret values are intentionally never displayed or edited from the browser. Edge Function source releases remain version-controlled and deployed through the repository CI workflow.

Before changing production Auth settings, SMTP, bucket visibility, or registration controls, verify the intended effect with a test account. Disabling an identity provider or email delivery can lock users out. Public Storage buckets expose content to anyone who knows the object URL.

## Verification

CI validates the edge function coverage, explicit JWT enforcement, frontend secret isolation, Super Admin role gate, provider allowlists, audit logging and the fixed read-only database query. Runtime provider operations still require the project-scoped Management API token and the corresponding scopes.
