-- Раздельные ссылки на карточки компании в Яндекс Картах и 2ГИС
alter table public.companies
  add column if not exists yandex_url text,
  add column if not exists gis_url text;

-- Раньше ссылка на карточку попадала в website. Переносим её в отдельные поля.
update public.companies
set
  yandex_url = case when website ~* 'yandex\.' then website else yandex_url end,
  gis_url = case when website ~* '2gis\.' then website else gis_url end,
  website = case when website ~* '(yandex|2gis)\.' then null else website end
where website ~* '(yandex|2gis)\.';
