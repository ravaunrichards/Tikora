begin;

alter table public.wallet_topup_orders
  add column if not exists payment_environment text not null default 'live';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wallet_topup_orders_payment_environment_check'
      and conrelid = 'public.wallet_topup_orders'::regclass
  ) then
    alter table public.wallet_topup_orders
      add constraint wallet_topup_orders_payment_environment_check
      check (payment_environment in ('live', 'sandbox'));
  end if;
end;
$$;

create index if not exists wallet_topup_orders_environment_created_idx
  on public.wallet_topup_orders(payment_environment, created_at desc);

comment on column public.wallet_topup_orders.payment_environment is
  'PayPal environment used to create and capture this order. Immutable after creation by server workflow; defaults legacy orders to live.';

commit;
