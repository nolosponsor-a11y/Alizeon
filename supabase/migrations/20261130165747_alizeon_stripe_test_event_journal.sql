create table public.alizeon_stripe_test_events (
  event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9_]{1,180}$'),
  event_type text not null check (event_type in ('checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','invoice.paid','invoice.payment_failed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted')),
  stripe_object_id text not null check (stripe_object_id ~ '^(cs_test_|in_|sub_)[A-Za-z0-9_]{1,180}$'),
  stripe_created_at timestamptz not null,
  api_version text check (length(api_version) <= 80),
  received_at timestamptz not null default now(),
  livemode boolean not null default false check (livemode = false)
);
alter table public.alizeon_stripe_test_events enable row level security;
revoke all on table public.alizeon_stripe_test_events from public, anon, authenticated, service_role;
grant select, insert on table public.alizeon_stripe_test_events to service_role;
comment on table public.alizeon_stripe_test_events is 'Stripe sandbox event receipt journal only. No raw payload, personal data or business entitlement mutation. Event IDs deduplicate retries.';