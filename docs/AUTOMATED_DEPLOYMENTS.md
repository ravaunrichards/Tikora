# Tikora automated production deployments

The production deployment workflow runs only after the **Tikora CI** workflow completes successfully on `main`. It deploys the exact tested commit and refuses to deploy if `main` has moved since that CI run. A manual run is also available from the Actions tab, but it must target the `main` branch and supply a full tested commit SHA.

## Required GitHub Actions secrets

Configure these under **Repository Settings → Secrets and variables → Actions → Secrets**:

| Secret | Required value |
|---|---|
| `RENDER_API_KEY` | Render API key with permission to deploy every Tikora production service. |
| `RENDER_SERVICE_IDS_JSON` | JSON array of every Tikora Render service ID, including the production website Static Site and all backend web services. |

Example shape (replace every placeholder with the actual service ID; do not commit real IDs if the repository treats them as private configuration):

```json
["srv-website-id","srv-api-gateway-id","srv-identity-id","srv-social-id","srv-live-id","srv-messaging-id","srv-media-id","srv-commerce-id","srv-notifications-id","srv-moderation-id","srv-admin-id"]
```

| Secret | Required value |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Supabase personal access token authorized to deploy Edge Functions to the production project. |

The Supabase project reference is the production project already recorded in [Production Activation](PRODUCTION_ACTIVATION.md). The workflow deploys all repository Edge Functions and lists the deployed functions afterward.

## What is deployed

- Render website Static Site and all listed Render backend services, using the exact CI-tested commit SHA.
- All Supabase Edge Functions in the repository, using the configured production project.
- Deployment requests fail the workflow when credentials or service IDs are missing, malformed, or rejected by the provider. They are not silently reported as successful.

## Deliberately gated operations

- **Hosted database migrations are not automatically pushed.** The production activation record documents pending migrations that must be reviewed and sequenced. Do not bypass that review with an unconditional `supabase db push`.
- LiveKit and PayPal are external managed providers. Their credentials and webhook configuration remain in provider/Supabase secret stores; deploying application code does not create merchant accounts, enable Egress, rotate credentials, or prove provider health.
- Android signing and Play Store publication remain separate release operations and require the private signing secrets and Play Console release approval.

## Verification

Open **Actions → Tikora post-CI production deployment**. A successful workflow means Render accepted deployment requests for every configured service and Supabase accepted the Edge Function deployment/list operation. Confirm each Render service reaches **Live** and run the Admin Centre provider-health checks before declaring external integrations operational.
