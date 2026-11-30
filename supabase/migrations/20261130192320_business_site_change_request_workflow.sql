create table public.business_site_change_requests (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id) on delete restrict,
 created_by uuid not null default auth.uid(),
 message text not null check(length(btrim(message)) between 5 and 1500),
 status text not null default 'pending' check(status in ('pending','resolved')),
 response text not null default '' check(length(response)<=1500),
 created_at timestamptz not null default now()
);
create index business_site_change_requests_company_created_idx on public.business_site_change_requests(company_id,created_at desc);
create unique index business_site_change_requests_one_pending on public.business_site_change_requests(company_id) where status='pending';
alter table public.business_site_change_requests enable row level security;
revoke all on public.business_site_change_requests from public,anon,authenticated,service_role;
grant select on public.business_site_change_requests to authenticated;
grant insert(company_id,message) on public.business_site_change_requests to authenticated;
grant update(status,response) on public.business_site_change_requests to authenticated;
create policy site_change_read on public.business_site_change_requests for select to authenticated using (
 exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.company_members m join public.companies c on c.id=m.company_id where m.company_id=business_site_change_requests.company_id and m.user_id=(select auth.uid()) and c.status='active' and (m.role='owner' or (m.role='manager' and c.business_plan='Premium'))));
create policy site_change_create on public.business_site_change_requests for insert to authenticated with check (
 created_by=(select auth.uid()) and status='pending' and response='' and exists(select 1 from public.company_members m join public.companies c on c.id=m.company_id where m.company_id=business_site_change_requests.company_id and m.user_id=(select auth.uid()) and c.status='active' and (m.role='owner' or (m.role='manager' and c.business_plan='Premium'))));
create policy site_change_admin_update on public.business_site_change_requests for update to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
