# TIKORA LIVE Goody Bag & Treasure Box

## Behaviour
- **Goody Bag:** viewers enter once without paying; after the countdown, the host draws up to the configured winner count using PostgreSQL random ordering. Every selected winner is credited from coins escrowed at launch. Unused funding is refunded to the host.
- **Treasure Box:** viewers claim first-come, first-served. Each successful claim is serialized by a row lock and credited once. Unclaimed funding is returned to the host after expiry.
- Both reward types use the existing wallets and wallet_transactions ledger. No client-side balance writes are trusted.

## Database
Apply `supabase/migrations/20261221060000_live_goody_bag_treasure_box.sql` to the TIKORA Supabase project before enabling the UI. The migration creates RLS-protected drop and entry tables, authenticated RPCs, wallet transaction types and a Realtime publication entry.

## UI
`src/LiveRewardDrops.tsx` is mounted in the LIVE control bar. Host-only controls launch funded drops; viewers enter or claim. The UI refreshes on Realtime updates and uses RPC results for wallet balance updates.

## Important operational note
The host must close an expired Treasure Box by calling `expire_tikora_live_treasure_box(p_drop_id)`; the UI follow-up should expose that host action after the countdown. Goody Bag drawing is explicitly host-triggered after expiry. A scheduled worker can later automate these expiry actions without changing the ledger model.
