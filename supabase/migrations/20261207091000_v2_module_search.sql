-- Both ordering columns descend. Tied timestamps are common after bulk imports.
CREATE INDEX business_custom_records_page_idx ON public.business_custom_records(company_id,module_key,created_at DESC,id DESC);
DROP INDEX public.business_custom_records_scope_idx;

-- Match the existing French case folding and NFD accent handling in Business.
CREATE FUNCTION alizeon_private.fold_module_search(value text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SECURITY INVOKER SET search_path='' AS $$
 SELECT lower(regexp_replace(normalize(value,NFD), U&'[\0300-\036f]', '', 'g') COLLATE pg_catalog."fr-x-icu")
$$;
REVOKE ALL ON FUNCTION alizeon_private.fold_module_search(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION alizeon_private.fold_module_search(text) TO authenticated;

CREATE FUNCTION public.business_module_search_page(p_company uuid,p_module text,p_search text,p_offset integer)
RETURNS SETOF public.business_custom_records
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE field_keys text[]; needle text;
BEGIN
 IF p_company IS NULL OR p_module IS NULL OR length(p_module)>40 OR p_offset IS NULL OR p_offset<0
    OR p_search IS NULL OR length(p_search)>200 THEN RAISE EXCEPTION 'Paramètres de recherche invalides'; END IF;
 SELECT array_agg(f->>'key') INTO field_keys FROM public.companies c
 CROSS JOIN LATERAL jsonb_array_elements(alizeon_private.custom_module_for(c.business_config,p_module)->'fields') f
 WHERE c.id=p_company AND c.status='active' AND c.business_plan='Premium';
 IF field_keys IS NULL THEN RETURN; END IF;
 needle:=alizeon_private.fold_module_search(btrim(p_search));
 RETURN QUERY
 SELECT r.* FROM public.business_custom_records r WHERE r.company_id=p_company AND r.module_key=p_module
 AND (needle='' OR EXISTS (
  SELECT 1 FROM unnest(field_keys) k
  WHERE strpos(alizeon_private.fold_module_search(CASE WHEN jsonb_typeof(r.data->k)='number'
    THEN trim_scale((r.data->>k)::numeric)::text ELSE r.data->>k END), needle)>0
 ))
 ORDER BY r.created_at DESC,r.id DESC LIMIT 41 OFFSET p_offset;
END $$;
REVOKE ALL ON FUNCTION public.business_module_search_page(uuid,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.business_module_search_page(uuid,text,text,integer) TO authenticated;
