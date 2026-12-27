-- Add WiPay as an independent hosted card checkout provider for wallet top-ups.
-- PayPal wallet checkout remains unchanged. Live activation remains gated by
-- verified merchant credentials and a passed test transaction.
begin;
alter table public.wallet_topup_orders
  drop constraint if exists wallet_topup_orders_provider_check;
alter table public.wallet_topup_orders
  add constraint wallet_topup_orders_provider_check
  check (provider in ('paypal','wipay'));
update public.payment_provider_activation
set adapter_available = true, updated_at = now()
where provider_id = 'wipay';
commit;
