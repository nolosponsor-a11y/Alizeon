ALTER TABLE public.studio_settings ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_settings FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
