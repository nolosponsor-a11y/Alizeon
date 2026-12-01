create table public.alizeon_audit_log (
 id uuid primary key default gen_random_uuid(),
 company_id uuid,
 actor_id uuid,
 entity text not null,
 operation text not null check(operation in ('INSERT','UPDATE','DELETE')),
 entity_id text,
 changed_fields text[] not null default '{}',
 created_at timestamptz not null default now()
);
create index alizeon_audit_company_date_idx on public.alizeon_audit_log(company_id,created_at desc);
alter table public.alizeon_audit_log enable row level security;
revoke all on public.alizeon_audit_log from public,anon,authenticated,service_role;
grant select on public.alizeon_audit_log to authenticated;
create policy audit_admin_read on public.alizeon_audit_log for select to authenticated using (exists(select 1 from public.studio_admins where user_id=(select auth.uid())));
create function alizeon_private.log_sensitive_change() returns trigger language plpgsql security definer set search_path='' as $$
declare v jsonb; o jsonb; n jsonb; cid uuid; rid text; keys text[];
begin
 if tg_op='INSERT' then v:=to_jsonb(new);
 elsif tg_op='DELETE' then v:=to_jsonb(old);
 else
 o:=to_jsonb(old);n:=to_jsonb(new);if o=n then return new;end if;v:=n;
 select coalesce(array_agg(k order by k),'{}'::text[]) into keys from jsonb_object_keys(n) as k where (o->k) is distinct from (n->k) and k not in ('updated_at','created_at');
 if cardinality(keys)=0 then return new;end if;
 end if;
 if tg_table_name='companies' then cid:=(v->>'id')::uuid;else cid:=(v->>'company_id')::uuid;end if;
 rid:=coalesce(v->>'id',v->>'company_id');
 insert into public.alizeon_audit_log(company_id,actor_id,entity,operation,entity_id,changed_fields) values(cid,auth.uid(),tg_table_name,tg_op,rid,coalesce(keys,'{}'::text[]));
 if tg_op='DELETE' then return old;else return new;end if;
end $$;
revoke all on function alizeon_private.log_sensitive_change() from public,anon,authenticated,service_role;
create trigger audit_company_change after insert or update or delete on public.companies for each row execute function alizeon_private.log_sensitive_change();
create trigger audit_membership_change after insert or update or delete on public.company_members for each row execute function alizeon_private.log_sensitive_change();
create trigger audit_publication_change after insert or update or delete on public.business_public_sites for each row execute function alizeon_private.log_sensitive_change();
create trigger audit_site_draft_change after insert or update or delete on public.business_site_settings for each row execute function alizeon_private.log_sensitive_change();
create trigger audit_subscription_change after insert or update or delete on public.studio_subscriptions for each row execute function alizeon_private.log_sensitive_change();
create trigger audit_site_request_change after insert or update or delete on public.business_site_change_requests for each row execute function alizeon_private.log_sensitive_change();
create trigger audit_billing_change after insert or update or delete on public.alizeon_stripe_test_company_billing for each row execute function alizeon_private.log_sensitive_change();
