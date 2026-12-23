# TIKORA SystemCare — dedicated Render service

## Deployment

SystemCare is deployed as an independent Node.js 24 Render Web Service from this repository:

- Service name: `tikora-systemcare`
- Repository root: `services/systemcare`
- Runtime: Node.js
- Build command: `npm install --omit=dev`
- Start command: `npm start`
- Health path: `/health`
- Application endpoint: `POST /api/diagnostics`

The service is deliberately separate from the existing TIKORA API, frontend, full-stack, LIVE and MeetWave resources.

## Runtime contract

The service is a narrow authenticated gateway to the existing `system-diagnostics` Supabase Edge Function. It does not duplicate or bypass the diagnostic engine.

Required Render environment variable:

- `SUPABASE_URL`: the HTTPS URL of the TIKORA Supabase project.

The signed-in browser passes its existing public Supabase API key and Supabase access token in request headers. The service never stores or logs the public key, access token, service-role key, LiveKit credentials or other provider secrets. The Edge Function independently validates the user JWT and Super Admin role for administrative actions.

Optional Render environment variable:

- `CORS_ORIGINS`: comma-separated exact browser origins allowed to call the service. If omitted, the service uses wildcard CORS; production should set the TIKORA production frontend origins.

## Routes

- `GET /health`: process/configuration readiness only. It does not claim Supabase, LiveKit, Render or browser media functionality has passed.
- `POST /api/diagnostics` with `{"action":"run"}`: forwards the authenticated Super Admin request to the diagnostic runner.
- `POST /api/diagnostics` with `{"action":"incidents"}`: forwards the authenticated Super Admin request for incident and repair-proposal history.

Only `run` and `incidents` are accepted. The service does not accept arbitrary URLs, SQL, shell commands, repair instructions or caller-supplied provider tokens. LIVE browser telemetry continues to use the existing authenticated Edge Function path.

## Safety and operational boundary

The diagnostic engine currently performs read-only provider checks and writes diagnostic evidence, incidents and approval-gated repair proposals. It does not execute repairs, restart Render services, roll back deployments, rotate credentials, modify production rows, apply migrations or run arbitrary commands. A proposed repair is not a completed repair.

The gateway applies request-size limits, explicit route/action allowlists, bearer-session requirements, upstream timeouts, response-size limits, no-store response headers and origin checks when configured. It forwards only the action and the caller's bearer token plus the public Supabase API key to the fixed TIKORA Edge Function URL.

## Admin Centre integration

Set `VITE_SYSTEMCARE_URL=https://tikora-systemcare.onrender.com` in the frontend build environment. The Admin Centre then checks the Render health endpoint and routes centralized run/history requests through SystemCare. If the URL is absent, the current direct Edge Function compatibility path remains available and the Admin Centre reports that the dedicated gateway is not configured.

The Render health check is only a service-readiness signal. The Admin Centre's authenticated diagnostics report is the source for database, LiveKit control-plane, LIVE room consistency, Render health and client lifecycle findings.
