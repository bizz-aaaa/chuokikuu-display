UPDATE public.offering_categories SET name='Tithes' WHERE code='ZAKA';
UPDATE public.offering_categories SET name='Offering' WHERE code='SADAKA';
INSERT INTO public.offering_categories (name, code, description, local_church_share, conference_share)
SELECT 'RM', 'RM', 'Resource Mobilization', 100, 0
WHERE NOT EXISTS (SELECT 1 FROM public.offering_categories WHERE code='RM');