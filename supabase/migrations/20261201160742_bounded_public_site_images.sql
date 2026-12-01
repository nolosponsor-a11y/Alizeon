alter table public.business_public_sites add column logo_image text not null default '' check (logo_image='' or (length(logo_image)<=40000 and logo_image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')), add column hero_image text not null default '' check (hero_image='' or (length(hero_image)<=180000 and hero_image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'));
grant select(logo_image,hero_image) on public.business_public_sites to anon,authenticated;
grant update(logo_image,hero_image) on public.business_public_sites to authenticated;
alter table public.business_site_settings add constraint draft_image_bounds check ((coalesce(configuration->>'logo_image','')='' or (length(coalesce(configuration->>'logo_image',''))<=40000 and coalesce(configuration->>'logo_image','') ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')) and (coalesce(configuration->>'hero_image','')='' or (length(coalesce(configuration->>'hero_image',''))<=180000 and coalesce(configuration->>'hero_image','') ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')));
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
 insert into public.business_site_revisions(company_id,snapshot) select p_company,jsonb_build_object('headline',s.title,'description',s.description,'contact_email',s.contact_email,'contact_phone',s.contact_phone,'theme',s.theme,'layout',s.layout,'eyebrow',s.eyebrow,'cta_label',s.cta_label,'about_text',s.about_text,'hours_text',s.hours_text,'practical_text',s.practical_text,'logo_image',s.logo_image,'hero_image',s.hero_image) from public.business_public_sites s where s.company_id=p_company;
 perform public.business_publish_site(p_company,d.headline,d.description,coalesce(cfg->>'contact_email',''),coalesce(cfg->>'contact_phone',''),coalesce(cfg->>'theme','forest'),true);
 update public.business_public_sites set layout=l,eyebrow=e,cta_label=c,about_text=a,hours_text=h,practical_text=p,logo_image=logo,hero_image=hero where company_id=p_company;
end $function$
;
revoke all on function public.studio_publish_managed_site(uuid) from public,anon;
grant execute on function public.studio_publish_managed_site(uuid) to authenticated;
