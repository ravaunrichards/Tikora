# LIVE gifting authorization and concurrency

Tikora continues to use its existing LIVE gift catalogue, \`send_gift\` transaction, wallet, gift-event ledger, combo sessions, creator gross-gift records, gifter progression and League scores. This change does not create a parallel wallet or gift ledger.

## Server-side protections

Migration \`027_live_gifting_access_hardening.sql\` updates the existing \`public.send_gift\` RPC so a gift is accepted only when:

- The signed-in sender's Tikora account is active.
- The requested LIVE room is active and the caller is permitted to view it under the room's public, followers-only, private-member or participant rules.
- The host has not paused gifts in that room.
- The recipient is an active host, co-host or Multi-Guest participant in the room.
- The recipient's account-level gift preferences allow receipt and, where selected, the sender follows the recipient.
- The gift exists in the active catalogue and the sender has enough wallet coins.

The RPC rejects null, zero, negative and over-limit gift quantities. All wallet debit, gift-event, transaction, combo, gifter-XP and League updates remain in one database transaction.

## Concurrent LIVE gifts

Gift sends take a shared lock on the LIVE room row instead of an exclusive lock. Multiple independent senders can therefore process gifts concurrently. The host pause/resume RPC updates that same row and must wait for already-running sends to finish, so a successful pause is authoritative for subsequent sends.

## Apply

After reviewing the migration, apply the repository's Supabase migrations in order:

\`\`\`bash
supabase db push
\`\`\`

Run the gifting regression check and the full repository CI workflow. PayPal coin packages remain disabled until an operator configures and approves them. Gift coins are not a promise of cash conversion, creator withdrawal or payout.
