create function public.studio_save_client(p_id uuid,p_name text,p_sector text,p_contact text,p_email text,p_status text,p_notes text) returns uuid language plpgsql security invoker set search_path='' as $$
declare cid uuid; begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Accès interdit' using errcode='42501'; end if;
 if nullif(btrim(p_name),'') is null or p_status not in ('Actif','En préparation','Archivé') then raise exception 'Fiche invalide'; end if;
 if p_id is null then
  insert into public.companies(name,slug,sector,status) values(btrim(p_name),'entreprise-'||gen_random_uuid()::text,p_sector,case when p_status='Actif' then 'active' when p_status='Archivé' then 'archived' else 'suspended' end) returning id into cid;
  insert into public.studio_clients(company_id,contact,email,status,notes) values(cid,p_contact,p_email,p_status,coalesce(p_notes,''));
 else
  cid:=p_id;
  perform 1 from public.companies where id=cid for update;
  if not found or not exists(select 1 from public.studio_clients where company_id=cid) then raise exception 'Client introuvable'; end if;
  if p_status<>'Actif' and exists(select 1 from public.studio_subscriptions where company_id=cid and status='Actif') then raise exception 'Suspendez les abonnements actifs avant de changer le statut du client'; end if;
  update public.companies set name=btrim(p_name),sector=p_sector,status=case when p_status='Actif' then 'active' when p_status='Archivé' then 'archived' else 'suspended' end where id=cid;
  update public.studio_clients set contact=p_contact,email=p_email,status=p_status,notes=coalesce(p_notes,'') where company_id=cid;
 end if; return cid;
end $$;
create function public.studio_convert_prospect(p_id uuid) returns uuid language plpgsql security invoker set search_path='' as $$
declare p public.studio_prospects%rowtype; cid uuid; begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Accès interdit' using errcode='42501'; end if;
 select * into p from public.studio_prospects where id=p_id for update;
 if not found or p.status in ('Converti','Perdu') or p.company_id is not null then raise exception 'Prospect non convertible'; end if;
 cid:=public.studio_save_client(null,p.name,p.sector,p.contact,p.email,'En préparation',p.notes);
 update public.studio_prospects set status='Converti',company_id=cid where id=p_id; return cid;
end $$;
create function public.studio_record_subscription(p_id uuid,p_expected_due date) returns uuid language plpgsql security invoker set search_path='' as $$
declare sub public.studio_subscriptions%rowtype; eid uuid; d date:=(now() at time zone 'Indian/Reunion')::date; begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Accès interdit' using errcode='42501'; end if;
 select * into sub from public.studio_subscriptions where id=p_id for update;
 if not found or sub.status<>'Actif' or sub.next_due is distinct from p_expected_due or sub.next_due>d or not exists(select 1 from public.studio_clients where company_id=sub.company_id and status='Actif') then raise exception 'Échéance modifiée, future ou abonnement inactif. Actualisez.'; end if;
 insert into public.studio_finance(company_id,subscription_id,period,entry_date,kind,label,amount_cents,notes) values(sub.company_id,sub.id,sub.next_due,d,'Recette','Abonnement '||sub.plan,case sub.plan when 'Essentiel' then 2990 when 'Pro' then 4990 when 'Premium' then 7990 end,'Paiement reçu hors plateforme, saisi manuellement') returning id into eid;
 update public.studio_subscriptions set next_due=(sub.next_due+interval '1 month')::date where id=sub.id; return eid;
end $$;
revoke all on function public.studio_save_client(uuid,text,text,text,text,text,text),public.studio_convert_prospect(uuid),public.studio_record_subscription(uuid,date) from public,anon,authenticated;
grant execute on function public.studio_save_client(uuid,text,text,text,text,text,text),public.studio_convert_prospect(uuid),public.studio_record_subscription(uuid,date) to authenticated;

