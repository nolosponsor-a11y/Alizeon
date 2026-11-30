alter policy private_site_insert on public.business_public_sites with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
alter policy private_site_update on public.business_public_sites using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
alter policy business_insert on public.business_site_settings with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
alter policy business_update on public.business_site_settings using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
revoke execute on function public.business_publish_site(uuid,text,text,text,text,text,boolean) from public, anon;
create table public.alizeon_stripe_test_company_billing (
 company_id uuid primary key references public.companies(id) on delete restrict,
 checkout_id text not null unique check(checkout_id ~ '^cs_test_[A-Za-z0-9_]{1,180}$'),
 plan text not null check(plan in ('Essentiel','Pro','Premium')),
 updated_at timestamptz not null default now()
);
alter table public.alizeon_stripe_test_company_billing enable row level security;
revoke all on public.alizeon_stripe_test_company_billing from public,anon,authenticated,service_role;
grant select,insert,update on public.alizeon_stripe_test_company_billing to service_role;
comment on table public.alizeon_stripe_test_company_billing is 'Isolated sandbox Checkout association; never controls actual company plan, access or accounts.';
