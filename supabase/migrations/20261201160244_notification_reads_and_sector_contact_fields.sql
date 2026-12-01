create table public.alizeon_notification_reads (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 event_key text not null check(length(event_key) between 1 and 200 and event_key ~ '^[A-Za-z0-9:_-]+$'),
 read_at timestamptz not null default now(),
 primary key(user_id,event_key)
);
alter table public.alizeon_notification_reads enable row level security;
revoke all on public.alizeon_notification_reads from public,anon,authenticated;
grant select,insert,delete on public.alizeon_notification_reads to authenticated;
create policy notification_own_read on public.alizeon_notification_reads for select to authenticated using (user_id=(select auth.uid()));
create policy notification_own_insert on public.alizeon_notification_reads for insert to authenticated with check (user_id=(select auth.uid()));
create policy notification_own_delete on public.alizeon_notification_reads for delete to authenticated using (user_id=(select auth.uid()));
alter table public.business_contacts add column details jsonb not null default '{}'::jsonb check(jsonb_typeof(details)='object' and octet_length(details::text)<=10000);
alter table public.business_requests add constraint business_request_details_bound check(jsonb_typeof(details)='object' and octet_length(details::text)<=24000) not valid;
alter table public.business_catalog add constraint business_catalog_details_bound check(jsonb_typeof(details)='object' and octet_length(details::text)<=10000) not valid;
