alter table public.companies
 add column stripe_test_managed boolean not null default false,
 add column stripe_test_status text not null default 'unlinked' check(stripe_test_status in ('unlinked','pending','active','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired','paused','expired')),
 add column stripe_test_paid boolean not null default false,
 add column stripe_test_plan text check(stripe_test_plan in ('Essentiel','Pro','Premium')),
 add column stripe_test_period_end timestamptz,
 add column stripe_test_synced_at timestamptz;
create or replace function alizeon_private.company_public_active(p_company uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.companies where id=p_company and status='active' and (not stripe_test_managed or (stripe_test_status='active' and stripe_test_paid and stripe_test_plan=business_plan and stripe_test_period_end>now())))
$$;
create policy test_billing_access_gate on public.business_catalog as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_contacts as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_ledger as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_requests as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_resources as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_tasks as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_site_change_requests as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
create policy test_billing_access_gate on public.business_public_sites as restrictive for all to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id)) with check (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or alizeon_private.company_public_active(company_id));
CREATE OR REPLACE FUNCTION public.business_receive_inquiry(p_slug text, p_name text, p_email text, p_message text, p_kind text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cid uuid; rid uuid; begin
 if p_name is null or p_email is null or p_message is null or p_kind is null or length(btrim(p_name)) not between 1 and 120 or length(btrim(p_email)) not between 3 and 254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(btrim(p_message)) not between 5 and 1500 or p_kind not in ('other','quote','booking','rental') then raise exception 'Demande invalide'; end if;
 select s.company_id into cid from public.business_public_sites s join public.companies c on c.id=s.company_id where s.slug=p_slug and s.published and alizeon_private.company_public_active(c.id) and (p_kind='other' or c.business_plan in ('Pro','Premium'));
 if not found then raise exception 'Formulaire indisponible'; end if;
 perform pg_advisory_xact_lock(hashtextextended(cid::text,0));
 if (select count(*) from public.business_requests where company_id=cid and created_at>now()-interval '1 hour' and details->>'source'='public_site')>=20 or (select count(*) from public.business_requests where company_id=cid and created_at>now()-interval '1 hour' and details->>'source'='public_site' and lower(details->>'email')=lower(btrim(p_email)))>=3 then raise exception 'Limite de demandes atteinte'; end if;
 insert into public.business_requests(company_id,kind,label,status,details) values(cid,p_kind,'Demande du site public','pending',jsonb_build_object('source','public_site','name',btrim(p_name),'email',lower(btrim(p_email)),'message',btrim(p_message))) returning id into rid; return rid;
end $function$
;
revoke all on function public.business_receive_inquiry(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.business_receive_inquiry(text,text,text,text,text) to service_role;
grant select on public.companies to service_role;
grant update(stripe_test_status,stripe_test_paid,stripe_test_plan,stripe_test_period_end,stripe_test_synced_at,business_plan) on public.companies to service_role;
create function public.alizeon_sync_test_entitlement(p_company uuid,p_checkout text,p_plan text,p_status text,p_paid boolean,p_period_end timestamptz,p_observed timestamptz) returns boolean language plpgsql security invoker set search_path='' as $$
declare c public.companies%rowtype;
begin
 if p_plan not in ('Essentiel','Pro','Premium') or p_status not in ('pending','active','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired','paused','expired') or p_observed is null or p_observed>now()+interval '1 minute' or p_paid is null then raise exception 'État de test invalide';end if;
 perform 1 from public.alizeon_stripe_test_company_billing where company_id=p_company and checkout_id=p_checkout and plan=p_plan for update;
 if not found then return false;end if;
 select * into c from public.companies where id=p_company for update;
 if not found or c.stripe_test_synced_at is not null and c.stripe_test_synced_at>p_observed then return false;end if;
 update public.companies set stripe_test_status=p_status,stripe_test_paid=p_paid,stripe_test_plan=p_plan,stripe_test_period_end=p_period_end,stripe_test_synced_at=p_observed,business_plan=case when stripe_test_managed and p_status='active' and p_paid and p_period_end>now() then p_plan else business_plan end where id=p_company;
 return true;
end $$;
revoke all on function public.alizeon_sync_test_entitlement(uuid,text,text,text,boolean,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.alizeon_sync_test_entitlement(uuid,text,text,text,boolean,timestamptz,timestamptz) to service_role;
create function public.studio_set_test_billing_mode(p_company uuid,p_enabled boolean) returns void language plpgsql security invoker set search_path='' as $$
declare c public.companies%rowtype;
begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select * into c from public.companies where id=p_company for update;
 if not found or c.status='archived' or p_enabled is null then raise exception 'Entreprise inaccessible';end if;
 if p_enabled and exists(select 1 from public.studio_subscriptions where company_id=p_company and status='Actif') then raise exception 'Terminez l’abonnement manuel avant d’activer la simulation Stripe';end if;
 update public.companies set stripe_test_managed=p_enabled,business_plan=case when p_enabled and stripe_test_status='active' and stripe_test_paid and stripe_test_period_end>now() then stripe_test_plan else business_plan end where id=p_company;
end $$;
revoke all on function public.studio_set_test_billing_mode(uuid,boolean) from public,anon;
grant execute on function public.studio_set_test_billing_mode(uuid,boolean) to authenticated;
create function alizeon_private.guard_manual_subscription_test_mode() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.status='Actif' and exists(select 1 from public.companies where id=new.company_id and stripe_test_managed) then raise exception 'Désactivez la simulation Stripe avant un abonnement manuel actif';end if;
 return new;
end $$;
revoke all on function alizeon_private.guard_manual_subscription_test_mode() from public,anon,authenticated;
create trigger guard_manual_subscription_test_mode before insert or update on public.studio_subscriptions for each row execute function alizeon_private.guard_manual_subscription_test_mode();

