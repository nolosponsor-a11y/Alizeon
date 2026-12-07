-- All rows below are fictional and exist only in the CI source database.
DO $guard$ BEGIN IF current_database()<>'alizeon_ci_source' THEN RAISE EXCEPTION 'CI source required'; END IF; END $guard$;
BEGIN;
INSERT INTO public.studio_admins(user_id) VALUES('10000000-0000-4000-8000-000000000001');
UPDATE public.studio_settings SET name='Studio CI fictif',client_goal=12,notes='Répétition de restauration' WHERE id=1;
INSERT INTO public.companies(id,name,slug,sector,business_plan) VALUES
 ('20000000-0000-4000-8000-000000000001','Entreprise fictive A','ci-source-a','Automobile','Premium'),
 ('20000000-0000-4000-8000-000000000002','Entreprise fictive B','ci-source-b','Beauté','Pro');
INSERT INTO public.company_members(company_id,user_id,role) VALUES
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','owner'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','owner');
INSERT INTO public.studio_clients(company_id,status) VALUES('20000000-0000-4000-8000-000000000001','Actif');
INSERT INTO public.studio_prospects(name,sector) VALUES('Prospect fictif','Automobile');
INSERT INTO public.studio_sites(company_id,name,status) VALUES('20000000-0000-4000-8000-000000000001','Site fictif','En ligne');
INSERT INTO public.studio_subscriptions(id,company_id,plan,status,next_due) VALUES('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Premium','Actif','2026-12-15');
INSERT INTO public.studio_finance(company_id,subscription_id,period,entry_date,kind,label,amount_cents) VALUES('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2026-11-15','2026-11-15','Recette','Paiement manuel fictif',7990);
INSERT INTO public.studio_planning(company_id,label,day) VALUES('20000000-0000-4000-8000-000000000001','Suivi fictif','2026-12-03');
INSERT INTO public.studio_support(company_id,label) VALUES('20000000-0000-4000-8000-000000000001','Assistance fictive');
INSERT INTO public.studio_documents(company_id,kind,label,amount_cents) VALUES('20000000-0000-4000-8000-000000000001','Devis','Brouillon fictif',13000);
INSERT INTO public.business_catalog(id,company_id,name,price_cents) VALUES
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Prestation A',2000),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Prestation B',3000);
INSERT INTO public.business_contacts(id,company_id,name,details) VALUES('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Contact fictif','{"vehicle_model":"Véhicule fictif"}');
INSERT INTO public.business_loyalty_events(company_id,contact_id,actor_user_id,kind,stamps_after,rewards_after) VALUES('20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','stamp',1,0);
UPDATE public.business_contacts SET details=jsonb_set(details,'{loyalty_stamps}','1'::jsonb,true) WHERE id='50000000-0000-4000-8000-000000000001';
INSERT INTO public.business_resources(id,company_id,name,kind,details) VALUES('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Ressource fictive','equipment','{"maintenance":"2026-12-10"}');
INSERT INTO public.business_requests(id,company_id,contact_id,catalog_id,resource_id,kind,label,status,starts_at,ends_at,amount_cents) VALUES
 ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','booking','Rendez-vous fictif','confirmed','2026-12-03T08:00:00Z','2026-12-03T09:00:00Z',2000);
INSERT INTO public.business_ledger(company_id,request_id,kind,amount_cents) VALUES('20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','receipt',2000);
INSERT INTO public.business_tasks(company_id,label,due) VALUES('20000000-0000-4000-8000-000000000001','Tâche fictive','2026-12-04');
INSERT INTO public.business_site_settings(company_id,headline,description,configuration) VALUES('20000000-0000-4000-8000-000000000001','Site fictif','Description fictive','{"theme":"forest","logo_image":"data:image/jpeg;base64,/9j/2Q=="}');
INSERT INTO public.business_public_sites(company_id,slug,title,published,logo_image) VALUES('20000000-0000-4000-8000-000000000001','ci-source-a','Site fictif',true,'data:image/jpeg;base64,/9j/2Q==');
INSERT INTO public.business_site_change_requests(company_id,created_by,message) VALUES('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Demande de changement fictive');
INSERT INTO public.business_site_revisions(company_id,snapshot) VALUES('20000000-0000-4000-8000-000000000001','{"headline":"Ancien titre fictif"}');
UPDATE public.companies SET business_config='{"modules":[{"key":"service_history","title":"Historique fictif","fields":[{"key":"client","label":"Client","type":"text","required":true},{"key":"price","label":"Montant","type":"number"},{"key":"date","label":"Date","type":"date"},{"key":"type","label":"Type","type":"choice","options":["A","B"]}]}]}' WHERE id='20000000-0000-4000-8000-000000000001';
-- A retired field must retain its type through backup and restoration.
UPDATE public.companies SET business_config=jsonb_insert(business_config,'{modules,0,fields,0}',
 '{"key":"retired","label":"Historique","type":"text"}') WHERE slug='ci-source-a';
UPDATE public.companies SET business_config=business_config #- '{modules,0,fields,0}' WHERE slug='ci-source-a';
INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES('20000000-0000-4000-8000-000000000001','service_history','{"client":"Fictif","price":25,"date":"2026-12-02","type":"A"}');
COMMIT;
