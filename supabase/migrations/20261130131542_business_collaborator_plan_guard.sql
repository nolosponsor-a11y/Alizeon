drop policy company_read on public.companies;
create policy company_read on public.companies for select to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=(select auth.uid())) or (status='active' and exists(select 1 from public.company_members m where m.company_id=companies.id and m.user_id=(select auth.uid()) and (m.role='owner' or companies.business_plan='Premium'))));

