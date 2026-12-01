create table public.studio_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table public.companies (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(btrim(name)) between 1 and 150),
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug)<=100),
 sector text not null default 'Autre',
 status text not null default 'active' check(status in ('active','suspended','archived')),
 created_at timestamptz not null default now()
);
create table public.company_members (
 company_id uuid not null references public.companies(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','manager','staff')),
 created_at timestamptz not null default now(),
 primary key(company_id,user_id)
);
create index company_members_user_idx on public.company_members(user_id);
alter table public.studio_admins enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
revoke all on public.studio_admins,public.companies,public.company_members from public,anon,authenticated;
grant select on public.studio_admins to authenticated;
grant select,insert,update on public.companies,public.company_members to authenticated;
grant delete on public.company_members to authenticated;
create policy studio_admin_self_read on public.studio_admins for select to authenticated using (user_id=(select auth.uid()));
create policy member_read on public.company_members for select to authenticated using (user_id=(select auth.uid()) or exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy member_admin_insert on public.company_members for insert to authenticated with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy member_admin_update on public.company_members for update to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy member_admin_delete on public.company_members for delete to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy company_read on public.companies for select to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or (status='active' and exists(select 1 from public.company_members m where m.company_id=companies.id and m.user_id=(select auth.uid()))));
create policy company_admin_insert on public.companies for insert to authenticated with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy company_admin_update on public.companies for update to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
