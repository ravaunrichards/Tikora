# Render Control Centre

## Purpose and access

Render Control Centre is mounted in Tikora Admin Centre and is available only to a Tikora `super_admin`. Every request calls the `render-admin-control` Supabase Edge Function. The function verifies the caller's Supabase access token and checks `public.tikora_admins.role = 'super_admin'` before accessing Render.

The Render API key is read only from the Edge Function runtime. It is never sent to the browser, displayed, written to Git, or included in Tikora audit details. Mutations are recorded in `public.tikora_admin_audit_log`.

## One-time Render connection

1. In Render Account Settings, create an API key restricted to the confirmed Tikora workspace. Grant read access for services, deployments, datastores, environment groups, Blueprints, projects/environments, workflows and monitoring. Grant write/run access only for the operations Tikora should control: service deployments and lifecycle, service settings, per-variable configuration, environment-group variables and custom domains.
2. Store the key in Supabase Dashboard → Tikora project → Project Settings → Edge Functions → Secrets as `RENDER_API_KEY`. If workspace audit records are required and the workspace key lacks that permission, store the separate organization audit-log key as `RENDER_AUDIT_API_KEY`.
3. Store the confirmed Render workspace ID as `RENDER_WORKSPACE_ID`. It is required for workspace log and audit-log requests.
4. Return to Tikora Admin Centre → Render Control Centre and refresh.

Do not put any of these values in a `VITE_*` variable, local frontend config, application source or a GitHub Actions variable. Render shows a newly generated API key only once. Revoke and recreate it if exposed.

## Controls available in Admin Centre

- **Workspace inventory:** services, Render Postgres, Key Value, environment groups, projects, Blueprints and Workflows.
- **Services:** inspect service configuration; deploy the latest commit; deploy with cleared build cache; suspend or resume services; set automatic deploy policy and deployment failure notifications.
- **Deployments:** review recent deployment status, trigger type, timestamps and commit metadata.
- **Environment variables:** list variable names and whether a value exists without retrieving the value; add/update one key at a time; delete a key only after exact-name confirmation; optionally trigger a deployment after saving.
- **Environment groups:** inspect group names, linked services, variable names and secret-file names; update a selected group variable without returning its value.
- **Custom domains:** list, add and remove service domains and inspect their verification status. DNS changes still happen at the DNS provider.
- **Projects & environments:** inspect project membership and environment protection state.
- **Monitoring:** query CPU and memory time series, recent service logs and service event history.
- **Workspace audit logs:** available when the configured key has the necessary audit-log permission. Some organization-wide audit capabilities require a separate organization audit-log key from an organization owner.

## Platform boundaries

Render is Tikora's hosting and infrastructure provider. It does not manage Tikora's end-user sign-in providers, authentication users, password/email confirmation, SMTP or Auth email templates, Supabase Storage buckets, Postgres RLS policies, or Tikora user records. Those controls already live in the separate **Supabase Control Centre**. The Render panel provides a direct link to it rather than presenting those features as Render settings.

The panel does not expose secret values, connection strings, database credentials, arbitrary API paths, SQL execution, account billing, organization membership, API-key creation/revocation, or destructive datastore deletion as one-click controls. Use the official Render Dashboard for those protected account-owner workflows.

## Safety notes

- Suspending a service causes downtime. The UI asks for confirmation; resuming may deploy the latest commit.
- Service suspension does not suspend its connected Postgres or Key Value resources.
- Saving a service environment variable uses the per-key API route. It does not replace the complete variable list.
- Environment values are write-only in this panel. They are not read into the UI or audit log.
- Deployment and service-setting changes are audited with resource IDs and changed field names only.
- Render API permission errors are shown as provider authorization failures; missing API scopes are not bypassed.

## API reference

- [Render API overview](https://render.com/docs/api)
- [API key permissions](https://render.com/docs/api-keys)
- [Service inventory and configuration](https://api-docs.render.com/reference/list-services)
- [Deploy history](https://api-docs.render.com/reference/list-deploys)
- [Environment variables](https://api-docs.render.com/reference/get-env-vars-for-service)
- [Projects and environments](https://render.com/docs/projects)
- [Environment variables and secrets](https://render.com/docs/configure-environment-variables)

## Reference repositories reviewed

- [Tikora permanent master reference index](https://github.com/ravaunrichards/Tikora-References)
- [Infrastructure and DevOps references](https://github.com/ravaunrichards/Tikora-Infrastructure-References)
- [API and integration references](https://github.com/ravaunrichards/Tikora-API-References)
- [Authentication and identity references](https://github.com/ravaunrichards/Tikora-Authentication-References)
- [Database references](https://github.com/ravaunrichards/Tikora-Database-References)
- [Security references](https://github.com/ravaunrichards/Tikora-Security-References)
- [UI/UX references](https://github.com/ravaunrichards/Tikora-UI-UX-References)

The production Admin Centre continues to use Tikora's verified Supabase and LiveKit control centres for those providers. Reference repositories are preserved as separate source archives and are not introduced as new runtime dependencies.

## Verification

Run `npm run check:render-admin-centre`, `npm run check:edge-functions`, `deno check supabase/functions/render-admin-control/index.ts`, `npm run typecheck` and `npm run build`. Live Render operations additionally require a valid workspace-scoped `RENDER_API_KEY` and the relevant API scopes.
