-- Cover the user_id foreign key on sandbox wallet transactions.
-- This keeps profile deletion and user-scoped sandbox ledger lookups efficient.
create index if not exists idx_wallet_sandbox_transactions_user_id
  on public.wallet_sandbox_transactions (user_id);
