create or replace function public.studio_save_client(p_id uuid,p_name text,p_sector text,p_contact text,p_email text,p_status text,p_notes text) returns uuid language plpgsql security invoker set search_path='' as $$
declare cid uuid; previous_status text; begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Accès interdit' using errcode='42501'; end if;
 if nullif(btrim(p_name),'') is null or p_status not in ('Actif','En préparation','Archivé') then raise exception 'Fiche invalide'; end if;
 if p_id is null then
  insert into public.companies(name,slug,sector,status) values(btrim(p_name),'entreprise-'||gen_random_uuid()::text,p_sector,case when p_status='Actif' then 'active' when p_status='Archivé' then 'archived' else 'suspended' end) returning id into cid;
  insert into public.studio_clients(company_id,contact,email,status,notes) values(cid,p_contact,p_email,p_status,coalesce(p_notes,''));
 else
  cid:=p_id;
  perform 1 from public.companies where id=cid for update;
  if not found then raise exception 'Client introuvable'; end if;
  select status into previous_status from public.studio_clients where company_id=cid;
  if not found then raise exception 'Client introuvable'; end if;
  if p_status<>'Actif' and exists(select 1 from public.studio_subscriptions where company_id=cid and status='Actif') then raise exception 'Suspendez les abonnements actifs avant de changer le statut du client'; end if;
  update public.companies set name=btrim(p_name),sector=p_sector,status=case when p_status='Actif' and previous_status='Actif' then status when p_status='Actif' then 'active' when p_status='Archivé' then 'archived' else 'suspended' end where id=cid;
  update public.studio_clients set contact=p_contact,email=p_email,status=p_status,notes=coalesce(p_notes,'') where company_id=cid;
 end if; return cid;
end $$;
create or replace function alizeon_private.validate_public_site() returns trigger language plpgsql security invoker set search_path='' as $$
declare c public.companies%rowtype; item jsonb; begin
 select * into c from public.companies where id=new.company_id;
 if not found or new.slug<>c.slug then raise exception 'Identifiant public incorrect'; end if;
 if jsonb_typeof(new.services)<>'array' then raise exception 'Catalogue public invalide';end if;
 for item in select value from jsonb_array_elements(new.services) loop
 if jsonb_typeof(item)<>'object' then raise exception 'Prestation invalide';end if;
 if (item - array['name','price_cents','duration_minutes'])<>'{}'::jsonb or jsonb_typeof(item->'name') is distinct from 'string' or length(item->>'name') not between 1 and 150 or jsonb_typeof(item->'price_cents') is distinct from 'number' or (item->>'price_cents') !~ '^[0-9]{1,9}$' or (item->>'price_cents')::numeric>100000000 or (item->'duration_minutes' is not null and jsonb_typeof(item->'duration_minutes')<>'null' and (jsonb_typeof(item->'duration_minutes')<>'number' or (item->>'duration_minutes') !~ '^[0-9]{1,5}$' or (item->>'duration_minutes')::numeric not between 1 and 10080)) then raise exception 'Prestation publique invalide';end if;
 end loop;
 new.inquiries_enabled:=c.business_plan in ('Pro','Premium');
 return new;
end $$;
