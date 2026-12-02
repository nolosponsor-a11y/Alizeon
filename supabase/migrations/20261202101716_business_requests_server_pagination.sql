CREATE INDEX business_requests_company_created_idx ON public.business_requests(company_id,created_at DESC,id DESC);
CREATE FUNCTION public.business_requests_page(p_company uuid,p_search text,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $fn$
DECLARE plan text; needle text:=lower(btrim(coalesce(p_search,''))); answer jsonb;
BEGIN
 IF p_company IS NULL OR p_offset IS NULL OR p_offset<0 OR p_offset>1000000 OR length(needle)>200 THEN RAISE EXCEPTION 'Pagination invalide'; END IF;
 SELECT business_plan INTO plan FROM public.companies WHERE id=p_company AND status='active';
 IF NOT FOUND THEN RETURN jsonb_build_object('total',0,'rows','[]'::jsonb); END IF;
 WITH filtered AS NOT MATERIALIZED (
  SELECT r.* FROM public.business_requests r
  WHERE r.company_id=p_company
   AND (plan<>'Essentiel' OR (r.kind='other' AND r.details->>'source'='public_site' AND r.starts_at IS NULL AND r.ends_at IS NULL AND r.amount_cents IS NULL AND r.contact_id IS NULL AND r.catalog_id IS NULL AND r.resource_id IS NULL))
   AND (needle='' OR strpos(lower(to_jsonb(r)::text),needle)>0)
 ), page AS (SELECT * FROM filtered ORDER BY created_at DESC,id DESC LIMIT 40 OFFSET p_offset)
 SELECT jsonb_build_object('total',(SELECT count(*) FROM filtered),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY created_at DESC,id DESC) FROM page),'[]'::jsonb)) INTO answer;
 RETURN answer;
END $fn$;
REVOKE ALL ON FUNCTION public.business_requests_page(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_requests_page(uuid,text,integer) TO authenticated;
