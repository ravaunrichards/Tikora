-- Seed the TikTok-style web recharge ladder and enable custom coin quantities.
-- Prices are the documented US web reference values checked in December 2026.
-- The custom rate is USD 0.0104 per coin; prices may vary by buyer region.
-- Packages are activated for web checkout. Native-app billing remains separately gated.

begin;

insert into public.wallet_topup_packages
  (label, coins, amount, currency_code, display_order, active)
values
  ('Starter', 30, 0.31, 'USD', 1, true),
  ('Small', 350, 3.65, 'USD', 2, true),
  ('Medium', 700, 7.25, 'USD', 3, true),
  ('Large', 1400, 14.49, 'USD', 4, true),
  ('Premium', 3500, 36.20, 'USD', 5, true),
  ('Super', 7000, 72.39, 'USD', 6, true),
  ('Ultimate', 17500, 180.99, 'USD', 7, true)
on conflict (label, currency_code) do nothing;

update public.wallet_topup_settings
set currency_code = 'USD',
    price_per_coin = 0.010400,
    min_custom_coins = 100,
    max_custom_coins = 100000,
    custom_enabled = true,
    updated_at = now()
where id = true;

commit;
