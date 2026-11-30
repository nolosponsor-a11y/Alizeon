alter table public.business_public_sites add column inquiries_enabled boolean not null default false;
grant select(inquiries_enabled) on public.business_public_sites to anon;
create function alizeon_private.validate_public_site() returns trigger language plpgsql security invoker set search_path='' as $$
declare c public.companies%rowtype; begin
 select * into c from public.companies where id=new.company_id;
 if not found or new.slug<>c.slug then raise exception 'Identifiant public incorrect'; end if;
 new.inquiries_enabled:=c.business_plan in ('Pro','Premium');
 return new;
end $$;
revoke all on function alizeon_private.validate_public_site() from public,anon,authenticated;
create trigger validate_public_site before insert or update on public.business_public_sites for each row execute function alizeon_private.validate_public_site();
create function alizeon_private.sync_company_public_site() returns trigger language plpgsql security definer set search_path='' as $$begin
 update public.business_public_sites set inquiries_enabled=(new.business_plan in ('Pro','Premium')),slug=new.slug where company_id=new.id;return new;
end $$;
revoke all on function alizeon_private.sync_company_public_site() from public,anon,authenticated;
create trigger sync_company_public_site after update of business_plan,slug on public.companies for each row execute function alizeon_private.sync_company_public_site();

