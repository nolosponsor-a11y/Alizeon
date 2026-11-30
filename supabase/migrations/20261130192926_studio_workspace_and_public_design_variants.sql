alter table public.companies add column workspace_theme text not null default 'auto' check(workspace_theme in ('auto','default','auto_blue','rental','beauty','artisan','food','sport'));
alter table public.business_public_sites add column layout text not null default 'classic' check(layout in ('classic','editorial','showcase','compact'));
alter table public.business_public_sites add column eyebrow text not null default 'SITE PROFESSIONNEL' check(length(eyebrow) between 1 and 80);
alter table public.business_public_sites add column cta_label text not null default 'Nous contacter' check(length(cta_label) between 1 and 60);
grant select(layout,eyebrow,cta_label) on public.business_public_sites to anon;
alter policy business_read on public.business_site_settings using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create function public.studio_publish_managed_site(p_company uuid) returns void language plpgsql security invoker set search_path='' as $$
declare d public.business_site_settings%rowtype; cfg jsonb; l text; e text; c text;
begin
 if not exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select * into d from public.business_site_settings where company_id=p_company for update;
 if not found then raise exception 'Brouillon introuvable';end if;
 cfg:=d.configuration;
 l:=coalesce(cfg->>'layout','classic'); e:=coalesce(nullif(btrim(cfg->>'eyebrow'),''),'SITE PROFESSIONNEL'); c:=coalesce(nullif(btrim(cfg->>'cta_label'),''),'Nous contacter');
 if l not in ('classic','editorial','showcase','compact') or length(e)>80 or length(c)>60 then raise exception 'Présentation invalide';end if;
 perform public.business_publish_site(p_company,d.headline,d.description,coalesce(cfg->>'contact_email',''),coalesce(cfg->>'contact_phone',''),coalesce(cfg->>'theme','forest'),true);
 update public.business_public_sites set layout=l,eyebrow=e,cta_label=c where company_id=p_company;
end $$;
revoke all on function public.studio_publish_managed_site(uuid) from public,anon;
grant execute on function public.studio_publish_managed_site(uuid) to authenticated;
