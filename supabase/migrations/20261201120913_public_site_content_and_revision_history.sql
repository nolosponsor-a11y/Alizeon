alter table public.business_public_sites add column about_text text not null default '' check (length(about_text)<=2000), add column hours_text text not null default '' check (length(hours_text)<=600), add column practical_text text not null default '' check (length(practical_text)<=1500);
grant select(about_text,hours_text,practical_text) on public.business_public_sites to anon,authenticated;
grant update(about_text,hours_text,practical_text) on public.business_public_sites to authenticated;
create table public.business_site_revisions (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 created_at timestamptz not null default now()
);
create index business_site_revisions_company_date_idx on public.business_site_revisions(company_id,created_at desc);
alter table public.business_site_revisions enable row level security;
revoke all on public.business_site_revisions from public,anon,authenticated;
grant select,insert on public.business_site_revisions to authenticated;
create policy revision_admin_read on public.business_site_revisions for select to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy revision_admin_insert on public.business_site_revisions for insert to authenticated with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create or replace function public.studio_publish_managed_site(p_company uuid) returns void language plpgsql security invoker set search_path='' as $$
declare d public.business_site_settings%rowtype; cfg jsonb; l text; e text; c text; a text; h text; p text;
begin
 if not exists(select 1 from public.studio_admins sa where sa.user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select * into d from public.business_site_settings where company_id=p_company for update;
 if not found then raise exception 'Brouillon introuvable';end if;
 cfg:=d.configuration;
 l:=coalesce(cfg->>'layout','classic'); e:=coalesce(nullif(btrim(cfg->>'eyebrow'),''),'SITE PROFESSIONNEL'); c:=coalesce(nullif(btrim(cfg->>'cta_label'),''),'Nous contacter');
 a:=coalesce(cfg->>'about_text','');h:=coalesce(cfg->>'hours_text','');p:=coalesce(cfg->>'practical_text','');
 if l not in ('classic','editorial','showcase','compact') or length(e)>80 or length(c)>60 or length(a)>2000 or length(h)>600 or length(p)>1500 then raise exception 'Présentation invalide';end if;
 insert into public.business_site_revisions(company_id,snapshot) select p_company,jsonb_build_object('headline',s.title,'description',s.description,'contact_email',s.contact_email,'contact_phone',s.contact_phone,'theme',s.theme,'layout',s.layout,'eyebrow',s.eyebrow,'cta_label',s.cta_label,'about_text',s.about_text,'hours_text',s.hours_text,'practical_text',s.practical_text) from public.business_public_sites s where s.company_id=p_company;
 perform public.business_publish_site(p_company,d.headline,d.description,coalesce(cfg->>'contact_email',''),coalesce(cfg->>'contact_phone',''),coalesce(cfg->>'theme','forest'),true);
 update public.business_public_sites set layout=l,eyebrow=e,cta_label=c,about_text=a,hours_text=h,practical_text=p where company_id=p_company;
end $$;
create function public.studio_restore_site_draft(p_company uuid,p_revision uuid) returns void language plpgsql security invoker set search_path='' as $$
declare v jsonb; begin
 if not exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select snapshot into v from public.business_site_revisions where company_id=p_company and id=p_revision;
 if not found then raise exception 'Version introuvable';end if;
 insert into public.business_site_settings(company_id,headline,description,configuration) values(p_company,v->>'headline',coalesce(v->>'description',''),v-array['headline','description'])
 on conflict(company_id) do update set headline=excluded.headline,description=excluded.description,configuration=public.business_site_settings.configuration||excluded.configuration;
end $$;
revoke all on function public.studio_restore_site_draft(uuid,uuid) from public,anon;
grant execute on function public.studio_restore_site_draft(uuid,uuid) to authenticated;
revoke all on function public.studio_publish_managed_site(uuid) from public,anon;
grant execute on function public.studio_publish_managed_site(uuid) to authenticated;
