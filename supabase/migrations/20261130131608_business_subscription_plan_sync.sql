create function alizeon_private.sync_subscription_business_plan() returns trigger language plpgsql security invoker set search_path='' as $$
declare cid uuid; begin
 if tg_op='DELETE' then cid:=old.company_id; else cid:=new.company_id; end if;
 if tg_op='UPDATE' and old.company_id is distinct from new.company_id then
 update public.companies c set business_plan=coalesce((select s.plan from public.studio_subscriptions s where s.company_id=c.id and s.status='Actif'),'Essentiel') where c.id=old.company_id;
 end if;
 if tg_op='INSERT' and new.status='Actif' or tg_op='DELETE' and old.status='Actif' or tg_op='UPDATE' and (old.status='Actif' or new.status='Actif') then
 update public.companies c set business_plan=coalesce((select s.plan from public.studio_subscriptions s where s.company_id=c.id and s.status='Actif'),'Essentiel') where c.id=cid;
 end if;return null;
end $$;
revoke all on function alizeon_private.sync_subscription_business_plan() from public,anon,authenticated;
create trigger sync_business_subscription after insert or update of plan,status,company_id or delete on public.studio_subscriptions for each row execute function alizeon_private.sync_subscription_business_plan();
