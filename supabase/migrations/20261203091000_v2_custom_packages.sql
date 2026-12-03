-- Staged migration: not applied to production. Nullable additions preserve old backups.
ALTER TABLE public.companies ADD COLUMN business_config jsonb, ADD COLUMN business_config_previous jsonb;
ALTER TABLE public.companies ADD CONSTRAINT business_config_bounds CHECK (business_config IS NULL OR (jsonb_typeof(business_config)='object' AND octet_length(business_config::text)<=16000) IS TRUE);
ALTER TABLE public.companies ADD CONSTRAINT business_config_previous_bounds CHECK (business_config_previous IS NULL OR (jsonb_typeof(business_config_previous)='object' AND octet_length(business_config_previous::text)<=16000) IS TRUE);
ALTER TABLE public.business_site_settings ADD COLUMN custom_site jsonb;
ALTER TABLE public.business_site_settings ADD CONSTRAINT business_site_settings_custom_site_bounds CHECK (custom_site IS NULL OR (jsonb_typeof(custom_site)='object' AND jsonb_typeof(custom_site->'title')='string' AND jsonb_typeof(custom_site->'html')='string' AND jsonb_typeof(custom_site->'css')='string' AND length(custom_site->>'title') BETWEEN 1 AND 150 AND length(custom_site->>'html') BETWEEN 1 AND 480000 AND length(custom_site->>'css')<=60000 AND octet_length(custom_site::text)<=620000) IS TRUE);
ALTER TABLE public.business_public_sites ADD COLUMN custom_site jsonb;
ALTER TABLE public.business_public_sites ADD CONSTRAINT business_public_sites_custom_site_bounds CHECK (custom_site IS NULL OR (jsonb_typeof(custom_site)='object' AND jsonb_typeof(custom_site->'title')='string' AND jsonb_typeof(custom_site->'html')='string' AND jsonb_typeof(custom_site->'css')='string' AND length(custom_site->>'title') BETWEEN 1 AND 150 AND length(custom_site->>'html') BETWEEN 1 AND 480000 AND length(custom_site->>'css')<=60000 AND octet_length(custom_site::text)<=620000) IS TRUE);
ALTER TABLE public.business_site_revisions ADD COLUMN custom_site jsonb;
ALTER TABLE public.business_site_revisions ADD CONSTRAINT business_site_revisions_custom_site_bounds CHECK (custom_site IS NULL OR (jsonb_typeof(custom_site)='object' AND jsonb_typeof(custom_site->'title')='string' AND jsonb_typeof(custom_site->'html')='string' AND jsonb_typeof(custom_site->'css')='string' AND length(custom_site->>'title') BETWEEN 1 AND 150 AND length(custom_site->>'html') BETWEEN 1 AND 480000 AND length(custom_site->>'css')<=60000 AND octet_length(custom_site::text)<=620000) IS TRUE);
GRANT UPDATE(custom_site) ON public.business_site_settings,public.business_public_sites TO authenticated;
GRANT SELECT(custom_site) ON public.business_public_sites TO anon;
CREATE OR REPLACE FUNCTION public.studio_publish_managed_site(p_company uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d public.business_site_settings%rowtype; cfg jsonb; l text; e text; c text; a text; h text; p text; logo text; hero text;
begin
 if not exists(select 1 from public.studio_admins sa where sa.user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select * into d from public.business_site_settings where company_id=p_company for update;
 if not found then raise exception 'Brouillon introuvable';end if;
 cfg:=d.configuration;
 l:=coalesce(cfg->>'layout','classic'); e:=coalesce(nullif(btrim(cfg->>'eyebrow'),''),'SITE PROFESSIONNEL'); c:=coalesce(nullif(btrim(cfg->>'cta_label'),''),'Nous contacter');
 a:=coalesce(cfg->>'about_text','');h:=coalesce(cfg->>'hours_text','');p:=coalesce(cfg->>'practical_text','');
 logo:=coalesce(cfg->>'logo_image','');hero:=coalesce(cfg->>'hero_image','');
 if not (logo='' or (length(logo)<=40000 and logo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')) or not (hero='' or (length(hero)<=180000 and hero ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')) then raise exception 'Image invalide';end if;
 if l not in ('classic','editorial','showcase','compact') or length(e)>80 or length(c)>60 or length(a)>2000 or length(h)>600 or length(p)>1500 then raise exception 'Présentation invalide';end if;
 insert into public.business_site_revisions(company_id,snapshot,custom_site) select p_company,jsonb_build_object('headline',s.title,'description',s.description,'contact_email',s.contact_email,'contact_phone',s.contact_phone,'theme',s.theme,'layout',s.layout,'eyebrow',s.eyebrow,'cta_label',s.cta_label,'about_text',s.about_text,'hours_text',s.hours_text,'practical_text',s.practical_text,'logo_image',s.logo_image,'hero_image',s.hero_image),s.custom_site from public.business_public_sites s where s.company_id=p_company;
 perform public.business_publish_site(p_company,d.headline,d.description,coalesce(cfg->>'contact_email',''),coalesce(cfg->>'contact_phone',''),coalesce(cfg->>'theme','forest'),true);
 update public.business_public_sites set layout=l,eyebrow=e,cta_label=c,about_text=a,hours_text=h,practical_text=p,logo_image=logo,hero_image=hero,custom_site=d.custom_site where company_id=p_company;
end $function$
;
CREATE OR REPLACE FUNCTION public.studio_restore_site_draft(p_company uuid, p_revision uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v jsonb; custom jsonb; begin
 if not exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select snapshot,custom_site into v,custom from public.business_site_revisions where company_id=p_company and id=p_revision;
 if not found then raise exception 'Version introuvable';end if;
 insert into public.business_site_settings(company_id,headline,description,configuration,custom_site) values(p_company,v->>'headline',coalesce(v->>'description',''),jsonb_build_object('logo_image','','hero_image','')||(v-array['headline','description']),custom)
 on conflict(company_id) do update set headline=excluded.headline,description=excluded.description,configuration=public.business_site_settings.configuration||excluded.configuration,custom_site=excluded.custom_site;
end $function$
;
CREATE OR REPLACE FUNCTION public.studio_restore_site_draft_checked(p_company uuid, p_revision uuid, p_draft_version bigint)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE dv bigint; v jsonb; custom jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_admins WHERE user_id=(SELECT auth.uid())) THEN RAISE EXCEPTION 'Administrateur requis' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.companies WHERE id=p_company FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Entreprise inaccessible'; END IF;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=p_company FOR UPDATE;
 IF dv IS DISTINCT FROM p_draft_version THEN RAISE EXCEPTION 'Brouillon modifié. Actualisez.'; END IF;
 IF FOUND THEN PERFORM public.studio_restore_site_draft(p_company,p_revision);
 ELSE
  SELECT snapshot,custom_site INTO v,custom FROM public.business_site_revisions WHERE company_id=p_company AND id=p_revision;
  IF NOT FOUND THEN RAISE EXCEPTION 'Version introuvable'; END IF;
  INSERT INTO public.business_site_settings(company_id,headline,description,configuration,custom_site)
  VALUES(p_company,v->>'headline',coalesce(v->>'description',''),jsonb_build_object('logo_image','','hero_image','')||(v-array['headline','description']),custom);
 END IF;
END $function$
;
