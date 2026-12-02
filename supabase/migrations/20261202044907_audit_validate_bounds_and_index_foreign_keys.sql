-- Migration appliquée au projet Alizéon le 02/12/2026.
-- Aucun changement de données ou de droits d'accès.
CREATE INDEX IF NOT EXISTS alizeon_stripe_test_billing_history_company_idx ON public.alizeon_stripe_test_billing_history (company_id);
CREATE INDEX IF NOT EXISTS alizeon_test_lead_receipts_prospect_idx ON public.alizeon_test_lead_receipts (prospect_id);
ALTER TABLE public.business_catalog VALIDATE CONSTRAINT business_catalog_details_bound;
ALTER TABLE public.business_requests VALIDATE CONSTRAINT business_request_details_bound;
