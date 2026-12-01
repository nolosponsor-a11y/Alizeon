alter table public.business_requests add constraint business_confirmed_booking_dates check (kind not in ('booking','rental') or status <> 'confirmed' or (starts_at is not null and ends_at is not null and ends_at > starts_at));
create index if not exists studio_finance_subscription_company_idx on public.studio_finance(subscription_id,company_id);
create table public.alizeon_stripe_test_billing_history (
 checkout_id text primary key check (checkout_id like 'cs_test_%'),
 company_id uuid not null references public.companies(id),
 plan text not null check (plan in ('Essentiel','Pro','Premium')),
 updated_at timestamptz not null,
 archived_at timestamptz not null default now()
);
alter table public.alizeon_stripe_test_billing_history enable row level security;
revoke all on public.alizeon_stripe_test_billing_history from public, anon, authenticated, service_role;
grant select,insert on public.alizeon_stripe_test_billing_history to service_role;
create function alizeon_private.archive_test_billing_link() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.checkout_id is distinct from old.checkout_id then
 insert into public.alizeon_stripe_test_billing_history(checkout_id,company_id,plan,updated_at) values(old.checkout_id,old.company_id,old.plan,old.updated_at);
 end if;
 return new;
end $$;
revoke all on function alizeon_private.archive_test_billing_link() from public,anon,authenticated;
grant execute on function alizeon_private.archive_test_billing_link() to service_role;
create trigger archive_test_billing_link before update on public.alizeon_stripe_test_company_billing for each row execute function alizeon_private.archive_test_billing_link();
