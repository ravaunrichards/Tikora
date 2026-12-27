-- Cover foreign-key lookups and parent-row maintenance for Money Movement.
-- Append-only additive indexes; no existing indexes, data, or ledger semantics are changed.
begin;

create index if not exists money_movement_destinations_provider_idx
  on public.money_movement_destinations (provider_id);

create index if not exists money_movement_events_transfer_idx
  on public.money_movement_events (transfer_id);

create index if not exists money_movement_ledger_entries_journal_idx
  on public.money_movement_ledger_entries (journal_id);

create index if not exists money_movement_payout_auth_authorized_by_idx
  on public.money_movement_payout_authorizations (authorized_by);

create index if not exists money_movement_transfers_destination_idx
  on public.money_movement_transfers (destination_id);

create index if not exists money_movement_transfers_payout_authorization_idx
  on public.money_movement_transfers (payout_authorization_id);

commit;
