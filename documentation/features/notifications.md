# TIKORA notifications

## Implemented behavior

- In-app notifications for follows, post likes, visible comments, direct messages, LIVE starts and co-host invitations.
- Database triggers enqueue events when corresponding records are inserted.
- Recipient-only row-level security protects notification reads and read-state changes.
- Supabase Realtime refreshes the current recipient's notification list.
- Users can mark one item or all items as read.
- Per-event preferences are persisted in `public.notification_preferences` and are editable from the Notifications screen.

## Data model

Migration: `database/migrations/202612120013_tikora_notifications.sql`.

- `notifications`: recipient, actor, event type, optional entity reference, JSON payload, read timestamp and creation timestamp.
- `notification_preferences`: one row per profile with switches for follows, likes, comments, messages, LIVE starts and co-host invitations.

## Security

- Clients cannot insert notification rows; trusted database triggers call a private security-definer enqueue function.
- Recipients can read only their own rows and update only `read_at`.
- Preference rows are scoped to the authenticated profile.
- The enqueue function suppresses self-notifications, inactive accounts and events across a block relationship.

## Verification and deployment

Run `npm run check` from the repository root. Apply migrations to a dedicated TIKORA Supabase project before testing authenticated workflows. CI validates code and migration conventions; it does not prove that production credentials, realtime publication settings or a deployed database are configured.
