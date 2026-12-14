# Tikora setup

## 1. Local front end

Requirements:
- Node.js 22.12 or later
- npm
- Git

Run:

\`\`\`bash
npm install
npm run dev
\`\`\`

Create a local \`.env.local\` from \`.env.example\` when connecting backend services.

## 2. Supabase

1. Create a Supabase project.
2. Install the Supabase CLI and link the local project.
3. Apply the schema migration:

   \`\`\`bash
   supabase db push
   \`\`\`

   This applies all committed migrations in order, including `007_live_chat_and_cohost_formats.sql and 008_creator_stories.sql` for persisted LIVE chat and Co-host format limits.

4. Configure the Edge Function secrets in the Supabase project:
   - \`LIVEKIT_URL\`
   - \`LIVEKIT_API_KEY\`
   - \`LIVEKIT_API_SECRET\`

   Supabase provides \`SUPABASE_URL\` and the project keys to deployed Edge Functions.

5. Deploy the token function:

   \`\`\`bash
   supabase functions deploy livekit-token
   \`\`\`

6. Put only the project URL and the public/anon key in local \`.env.local\`:
   - \`VITE_SUPABASE_URL\`
   - \`VITE_SUPABASE_ANON_KEY\`

Never use a Supabase service-role key or LiveKit API secret in a Vite \`VITE_*\` variable or browser bundle.

## 3. LiveKit

Create a LiveKit project and use its server URL, API key and API secret as the Supabase Edge Function secrets above. The browser obtains short-lived room tokens from the Edge Function; it must never mint them itself.

The current app includes the LiveKit room client and a protected token endpoint foundation. Production publishing requires the authenticated room-creation / participant-invitation / room-status API flow to be connected before the browser joins. Do not expose a room token to an unauthenticated client.

## 4. Checks

\`\`\`bash
npm run typecheck
npm run build
\`\`\`

The GitHub Actions workflow runs these checks on pushes and pull requests.

## 5. Current preview limitations

The browser experience currently uses locally persisted preview data. The local gift demo changes the browser's sample balance only. Real authentication, feed persistence, cross-user live chat, co-host invitations, live video publishing, battle scoring and payment settlement are not live until the corresponding Supabase and LiveKit services are configured, deployed and connected.

The included \`send_gift\` SQL function is the server-side atomic ledger foundation; production wallet top-ups still require a payment provider, verified webhooks, idempotency controls and reconciliation before money can be accepted.
