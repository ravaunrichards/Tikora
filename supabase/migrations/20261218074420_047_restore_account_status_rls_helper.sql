-- RLS policies call this boolean-only helper when checking profile, post,
-- messaging and LIVE visibility. It intentionally reveals no lifecycle fields.
-- The helper must be executable by API roles for those policies to evaluate.
grant execute on function public.is_tikora_account_active(uuid) to anon, authenticated;

comment on function public.is_tikora_account_active(uuid) is
  'Boolean-only account eligibility helper used by Tikora row-level security policies. Exposes no lifecycle status fields.';
