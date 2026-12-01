CREATE OR REPLACE FUNCTION public.studio_restore_site_draft(p_company uuid, p_revision uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v jsonb; begin
 if not exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select snapshot into v from public.business_site_revisions where company_id=p_company and id=p_revision;
 if not found then raise exception 'Version introuvable';end if;
 insert into public.business_site_settings(company_id,headline,description,configuration) values(p_company,v->>'headline',coalesce(v->>'description',''),jsonb_build_object('logo_image','','hero_image','')||(v-array['headline','description']))
 on conflict(company_id) do update set headline=excluded.headline,description=excluded.description,configuration=public.business_site_settings.configuration||excluded.configuration;
end $function$
;
revoke all on function public.studio_restore_site_draft(uuid,uuid) from public,anon;
grant execute on function public.studio_restore_site_draft(uuid,uuid) to authenticated;
create function public.studio_export_snapshot() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare payload jsonb;
begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select jsonb_build_object('format','alizeon-data-export-v2','exported_at',now(),'tables',jsonb_build_object('companies',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.companies x),'company_members',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.company_members x),'studio_admins',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_admins x),'studio_settings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_settings x),'studio_prospects',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_prospects x),'studio_clients',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_clients x),'studio_sites',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_sites x),'studio_subscriptions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_subscriptions x),'studio_finance',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_finance x),'studio_planning',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_planning x),'studio_support',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_support x),'studio_documents',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_documents x),'business_catalog',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_catalog x),'business_contacts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_contacts x),'business_ledger',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_ledger x),'business_public_sites',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_public_sites x),'business_requests',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_requests x),'business_resources',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_resources x),'business_site_change_requests',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_change_requests x),'business_site_settings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_settings x),'business_site_revisions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_revisions x),'business_tasks',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_tasks x),'alizeon_audit_log',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.alizeon_audit_log x)), 'limitations','Exclut comptes Auth, secrets, données Stripe, marqueurs de lecture. Export cohérent SQL, non destiné à une restauration directe en production.') into payload;
 if octet_length(payload::text)>25000000 then raise exception 'Export trop volumineux : effectuer une sauvegarde administrateur de la base.';end if;
 return payload;
end $$;
revoke all on function public.studio_export_snapshot() from public,anon;
grant execute on function public.studio_export_snapshot() to authenticated;
