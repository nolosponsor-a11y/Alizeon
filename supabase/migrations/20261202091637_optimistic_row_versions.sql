-- Additive revision metadata; no business values are changed.
CREATE FUNCTION alizeon_private.bump_row_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
BEGIN
 NEW.row_version := OLD.row_version + 1;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION alizeon_private.bump_row_version() FROM PUBLIC, anon, authenticated;
ALTER TABLE public.business_catalog ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_catalog
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_contacts ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_contacts
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_requests ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_requests
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_tasks ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_tasks
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_resources ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_resources
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_ledger ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_ledger
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_prospects ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_prospects
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_sites ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_sites
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_subscriptions ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_subscriptions
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_finance ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_finance
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_planning ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_planning
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_support ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_support
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_documents ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_documents
FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
