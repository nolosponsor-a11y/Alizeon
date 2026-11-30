alter table public.companies add column business_plan text not null default 'Essentiel' check(business_plan in ('Essentiel','Pro','Premium'));
update public.companies c set business_plan=s.plan from public.studio_subscriptions s where s.company_id=c.id and s.status='Actif';
create schema if not exists alizeon_private;
revoke all on schema alizeon_private from public,anon,authenticated;
grant usage on schema alizeon_private to anon,authenticated;
create function alizeon_private.company_public_active(p_company uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.companies where id=p_company and status='active')$$;
revoke all on function alizeon_private.company_public_active(uuid) from public,anon,authenticated;
grant execute on function alizeon_private.company_public_active(uuid) to anon,authenticated;
create table public.business_public_sites (
 company_id uuid primary key references public.companies(id),
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=100),
 title text not null check(length(btrim(title)) between 1 and 150),
 description text not null default '' check(length(description)<=3000),
 contact_email text not null default '' check(length(contact_email)<=254),
 contact_phone text not null default '' check(length(contact_phone)<=40),
 theme text not null default 'forest' check(theme in ('forest','rose','ocean','sand')),
 services jsonb not null default '[]' check(jsonb_typeof(services)='array' and jsonb_array_length(services)<=100),
 published boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.business_public_sites enable row level security;
revoke all on public.business_public_sites from public,anon,authenticated;
grant select(slug,title,description,contact_email,contact_phone,theme,services,published) on public.business_public_sites to anon;
grant select,insert,update on public.business_public_sites to authenticated;
create policy public_site_read on public.business_public_sites for select to anon using(published and alizeon_private.company_public_active(company_id));
create policy private_site_read on public.business_public_sites for select to authenticated using((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) or exists(select 1 from public.company_members m join public.companies c on c.id=m.company_id where m.company_id=business_public_sites.company_id and m.user_id=(select auth.uid()) and c.status='active'));
create policy private_site_insert on public.business_public_sites for insert to authenticated with check((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) or (exists(select 1 from public.company_members m join public.companies c on c.id=m.company_id where m.company_id=business_public_sites.company_id and m.user_id=(select auth.uid()) and m.role in ('owner','manager') and c.status='active')));
create policy private_site_update on public.business_public_sites for update to authenticated using((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) or (exists(select 1 from public.company_members m join public.companies c on c.id=m.company_id where m.company_id=business_public_sites.company_id and m.user_id=(select auth.uid()) and m.role in ('owner','manager') and c.status='active'))) with check((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid()))) or (exists(select 1 from public.company_members m join public.companies c on c.id=m.company_id where m.company_id=business_public_sites.company_id and m.user_id=(select auth.uid()) and m.role in ('owner','manager') and c.status='active')));
revoke update on public.business_public_sites from authenticated;
grant update(title,description,contact_email,contact_phone,theme,services,published,updated_at) on public.business_public_sites to authenticated;
create function public.business_publish_site(p_company uuid,p_title text,p_description text,p_email text,p_phone text,p_theme text,p_published boolean) returns void language plpgsql security invoker set search_path='' as $$
declare c public.companies%rowtype; items jsonb; begin
 select * into c from public.companies where id=p_company;
 if not found or c.status<>'active' then raise exception 'Entreprise non active ou inaccessible'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('name',name,'price_cents',price_cents,'duration_minutes',duration_minutes) order by name),'[]'::jsonb) into items from (select name,price_cents,duration_minutes from public.business_catalog where company_id=p_company and active order by name limit 100) x;
 insert into public.business_public_sites(company_id,slug,title,description,contact_email,contact_phone,theme,services,published,updated_at) values(p_company,c.slug,btrim(p_title),coalesce(p_description,''),coalesce(p_email,''),coalesce(p_phone,''),p_theme,items,p_published,now())
 on conflict(company_id) do update set title=excluded.title,description=excluded.description,contact_email=excluded.contact_email,contact_phone=excluded.contact_phone,theme=excluded.theme,services=excluded.services,published=excluded.published,updated_at=now();
end $$;
revoke all on function public.business_publish_site(uuid,text,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.business_publish_site(uuid,text,text,text,text,text,boolean) to authenticated;
create policy business_plan_gate on public.business_contacts as restrictive for all to authenticated using ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_contacts.company_id and c.business_plan in ('Pro','Premium')))) with check ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_contacts.company_id and c.business_plan in ('Pro','Premium'))));
create policy business_plan_gate on public.business_requests as restrictive for all to authenticated using ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_requests.company_id and c.business_plan in ('Pro','Premium')))) with check ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_requests.company_id and c.business_plan in ('Pro','Premium'))));
create policy business_plan_gate on public.business_tasks as restrictive for all to authenticated using ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_tasks.company_id and c.business_plan in ('Pro','Premium')))) with check ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_tasks.company_id and c.business_plan in ('Pro','Premium'))));
create policy business_plan_gate on public.business_resources as restrictive for all to authenticated using ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_resources.company_id and c.business_plan in ('Premium')))) with check ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_resources.company_id and c.business_plan in ('Premium'))));
create policy business_plan_gate on public.business_ledger as restrictive for all to authenticated using ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_ledger.company_id and c.business_plan in ('Premium')))) with check ((exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or exists(select 1 from public.companies c where c.id=business_ledger.company_id and c.business_plan in ('Premium'))));
create function public.business_receive_inquiry(p_slug text,p_name text,p_email text,p_message text,p_kind text) returns uuid language plpgsql security invoker set search_path='' as $$
declare cid uuid; rid uuid; begin
 if length(btrim(p_name)) not between 1 and 120 or length(btrim(p_email)) not between 3 and 254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(btrim(p_message)) not between 5 and 1500 or p_kind not in ('other','quote','booking','rental') then raise exception 'Demande invalide'; end if;
 select s.company_id into cid from public.business_public_sites s join public.companies c on c.id=s.company_id where s.slug=p_slug and s.published and c.status='active' and c.business_plan in ('Pro','Premium');
 if not found then raise exception 'Formulaire indisponible'; end if;
 perform pg_advisory_xact_lock(hashtextextended(cid::text,0));
 if (select count(*) from public.business_requests where company_id=cid and created_at>now()-interval '1 hour' and details->>'source'='public_site')>=20 or (select count(*) from public.business_requests where company_id=cid and created_at>now()-interval '1 hour' and details->>'source'='public_site' and lower(details->>'email')=lower(btrim(p_email)))>=3 then raise exception 'Limite de demandes atteinte'; end if;
 insert into public.business_requests(company_id,kind,label,status,details) values(cid,p_kind,'Demande du site public','pending',jsonb_build_object('source','public_site','name',btrim(p_name),'email',lower(btrim(p_email)),'message',btrim(p_message))) returning id into rid; return rid;
end $$;
revoke all on function public.business_receive_inquiry(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.business_receive_inquiry(text,text,text,text,text) to service_role;
create index business_requests_public_inquiry_idx on public.business_requests(company_id,created_at) where details->>'source'='public_site';

