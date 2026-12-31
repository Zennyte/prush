-- The restaurant is called Gacë from 31 December 2026 (a real restaurant in Prishtina has a name close to the old one).
-- "prush" in small letters is the everyday word for embers and stays. The name before this is kept in settings.old_name.
insert into settings (key, value) select 'old_name', value from settings where key = 'company' on conflict (key) do nothing;
update settings set value = replace(value::text, 'Prush', 'Gacë')::jsonb where key <> 'old_name' and value::text like '%Prush%';
update content set sq = replace(sq, 'Prush', 'Gacë'), en = replace(en, 'Prush', 'Gacë'), de = replace(de, 'Prush', 'Gacë') where (sq || en || de) like '%Prush%';
update menu_items set name_sq = replace(name_sq, 'Prush', 'Gacë'), name_en = replace(name_en, 'Prush', 'Gacë'), name_de = replace(name_de, 'Prush', 'Gacë'), desc_sq = replace(desc_sq, 'Prush', 'Gacë'), desc_en = replace(desc_en, 'Prush', 'Gacë'), desc_de = replace(desc_de, 'Prush', 'Gacë') where (name_sq || name_en || name_de || desc_sq || desc_en || desc_de) like '%Prush%';
