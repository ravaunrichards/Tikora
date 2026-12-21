-- Add covering indexes for the administrative foreign keys identified by Supabase's
-- performance advisor. These indexes preserve data and improve parent-row maintenance.

begin;

create index if not exists idx_company_departments_created_by on public.company_departments(created_by);
create index if not exists idx_company_departments_parent_department_id on public.company_departments(parent_department_id);
create index if not exists idx_company_employee_assignments_assigned_by on public.company_employee_assignments(assigned_by);
create index if not exists idx_company_employee_assignments_job_title_id on public.company_employee_assignments(job_title_id);
create index if not exists idx_company_job_titles_created_by on public.company_job_titles(created_by);
create index if not exists idx_company_job_titles_department_id on public.company_job_titles(department_id);
create index if not exists idx_gifter_badge_admin_overrides_level on public.gifter_badge_admin_overrides(level);
create index if not exists idx_gifter_badge_admin_overrides_revoked_by on public.gifter_badge_admin_overrides(revoked_by);
create index if not exists idx_tikora_admin_audit_log_actor_user_id on public.tikora_admin_audit_log(actor_user_id);
create index if not exists idx_tikora_admin_audit_log_target_user_id on public.tikora_admin_audit_log(target_user_id);
create index if not exists idx_tikora_admins_created_by on public.tikora_admins(created_by);
create index if not exists idx_wallet_topup_settings_updated_by on public.wallet_topup_settings(updated_by);

commit;
