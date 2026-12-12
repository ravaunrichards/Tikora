# TIKORA backend

The privileged production runtime currently lives in **Supabase Edge Functions** under `supabase/functions/`. The `backend/` directory now contains reusable HTTP, validation, API, repository, event, job, queue, worker, scheduler, realtime and webhook contracts for that runtime.

## Implemented Edge Function endpoints

- `POST /functions/v1/live-session-start` — authenticates the caller, checks active account state, creates a LiveKit room and persists the LIVE session. Failed persistence triggers best-effort room cleanup.
- `POST /functions/v1/livekit-token` — verifies the Supabase user, session visibility, participant role, follow relationship and reciprocal block restrictions before issuing a short-lived LiveKit token.
- `POST /functions/v1/live-session-end` — host-only room shutdown and session finalization.

The endpoint contract is documented in [api/v1/openapi.yaml](api/v1/openapi.yaml). The deployment script remains in [edge-functions/deploy.sh](edge-functions/deploy.sh).

## Backend module boundaries

| Directory | Responsibility |
| --- | --- |
| `api/v1` | Versioned OpenAPI contract for deployed endpoints |
| `controllers` | Request parsing and input validation |
| `events` | Immutable event envelope |
| `jobs` / `queues` / `workers` | Background processing contracts and dispatch |
| `middleware` | Request correlation, CORS policy and bearer parsing |
| `models` | API envelopes and common model helpers |
| `realtime` | Allowlisted realtime topic naming |
| `repositories` | Database adapter contracts |
| `routes` | Registry of currently implemented Edge Function routes |
| `schedulers` | Scheduled-task contract |
| `services` | Safe service error mapping |
| `webhooks` | Provider event idempotency key contract |

## Local contract checks

From the repository root:

```sh
npm run check --prefix backend
```

## Security requirements

- Verify Supabase JWTs with Supabase Auth; never trust a user ID or role supplied in request JSON.
- Keep `SUPABASE_SERVICE_ROLE_KEY`, LiveKit API secrets and payment-provider secrets in server-side secret storage only.
- Apply authorization in database policies and trusted service code. Client-side visibility checks are not authorization.
- Restrict CORS to exact production origins; the helper reflects only configured allowlist origins.
- Apply distributed rate limits and abuse controls at the edge/API gateway. The request helper is not a rate limiter.
- Verify webhook signatures over the raw request body before processing; persist event IDs with a database uniqueness constraint before acknowledging delivery.
- Queue adapters must provide durable delivery, retries, visibility timeouts and dead-letter handling. In-memory queues are not production-safe.
- Realtime topics must be authorized server-side; topic-name validation alone does not grant access.

## Integration status

The contracts and tests are implemented, but they are not a substitute for concrete durable queue/database adapters, distributed rate limiting, payment webhook endpoints, media-processing workers, or additional product APIs. Do not expose an endpoint until its implementation, authorization policy, migration and integration tests are complete.

## Deployment

Deploy only to the dedicated TIKORA Supabase project. Follow [supabase/functions/README.md](../supabase/functions/README.md) and use the guarded deployment script. No production deployment is performed by this repository change.
