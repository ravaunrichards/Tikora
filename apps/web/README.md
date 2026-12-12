# TIKORA Web

React 19 + TypeScript + Vite web client backed by Supabase.

## Run locally

1. Use Node.js 22 or later.
2. Create a dedicated Supabase project for TIKORA. Do not reuse another product's project.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Apply the SQL migrations in `database/migrations/` to the dedicated TIKORA database, in filename order. Review the migration notes and back up any existing database before applying changes.
5. Run `npm install`.
6. Run `npm run dev`.

## Implemented in the current web client

- Responsive TIKORA application shell.
- Supabase email one-time-link sign-in, session restoration, sign-out and auth-state subscription.
- Profile lookup and editing (display name and bio).
- Public For You feed and Following feed.
- Text, photo and video post publishing through Supabase Storage.
- Image and video playback in feed posts.
- Post likes and follow/unfollow controls.
- Comment loading and submission.
- Clear pending states for LIVE and Discover rather than presenting those sections as operational.

## Not yet implemented or not verified

- Working LIVE creation, broadcast publishing/subscribing, room lifecycle and realtime chat.
- Co-host invitations and multi-host layouts; multi-guest is a separate feature and must remain distinct.
- Messaging, inbox, delivery/read receipts and notifications.
- Search, recommendations, creator studio, editing, music licensing, effects and transcoding.
- Gifts, wallet, payment capture, creator earnings and payouts.
- Admin console and operational moderation workflows.
- Native Android/iOS applications and store signing.
- Browser end-to-end, realtime, provider sandbox, load and mobile QA.
- A production TIKORA Supabase environment and production deployment.

The database and provider packages contain foundations for some of these capabilities. A schema, SDK helper or UI preview is not evidence that an end-to-end feature is operational. Do not expose provider secrets in the browser or commit them to the repository.
