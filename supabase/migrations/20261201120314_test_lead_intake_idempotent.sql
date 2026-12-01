create table public.alizeon_test_lead_receipts (
 request_id uuid primary key,
 prospect_id uuid not null references public.studio_prospects(id) on delete cascade,
 received_at timestamptz not null default now()
);
alter table public.alizeon_test_lead_receipts enable row level security;
revoke all on public.alizeon_test_lead_receipts from public,anon,authenticated,service_role;
grant select,insert on public.alizeon_test_lead_receipts to service_role;
grant insert,select on public.studio_prospects to service_role;
create function public.alizeon_receive_test_lead(p_request_id uuid,p_name text,p_sector text,p_email text,p_plan text,p_project text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
 if p_request_id is null or p_name is null or length(trim(p_name)) not between 2 and 100 or p_sector is null or p_sector not in ('Automobile','Beauté','Artisanat','Restauration','Location automobile','Sport & coaching','Autre') or p_email is null or length(p_email)>120 or p_email !~* '^[a-z0-9._%+-]+@example[.]com$' or p_plan is null or p_plan not in ('À définir','Essentiel','Pro','Premium') or p_project is null or length(trim(p_project)) not between 5 and 1000 then raise exception 'invalid_test_lead'; end if;
 perform pg_catalog.pg_advisory_xact_lock(9167001);
 select prospect_id into v_id from public.alizeon_test_lead_receipts where request_id=p_request_id;
 if found then return v_id; end if;
 if (select count(*) from public.alizeon_test_lead_receipts where received_at>now()-interval '1 hour')>=10 then raise exception 'test_rate_limit'; end if;
 insert into public.studio_prospects(name,sector,email,status,notes) values('[TEST] '||trim(p_name),p_sector,lower(trim(p_email)),'À contacter','Demande fictive du site officiel. Formule : '||p_plan||chr(10)||trim(p_project)) returning id into v_id;
 insert into public.alizeon_test_lead_receipts(request_id,prospect_id) values(p_request_id,v_id);
 return v_id;
end $$;
revoke all on function public.alizeon_receive_test_lead(uuid,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.alizeon_receive_test_lead(uuid,text,text,text,text,text) to service_role;
