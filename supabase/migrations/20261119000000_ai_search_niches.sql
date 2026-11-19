create table public.ai_search_niches (
  id integer generated always as identity primary key,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 300),
  queries text[] not null default '{}'
);

create unique index ai_search_niches_name_idx on public.ai_search_niches (lower(name));

alter table public.ai_search_niches enable row level security;
revoke all on public.ai_search_niches from anon, authenticated;
grant select, insert, update on public.ai_search_niches to authenticated;

create policy ai_search_niches_select on public.ai_search_niches
  for select to authenticated using (public.is_allowed_user());

create policy ai_search_niches_insert on public.ai_search_niches
  for insert to authenticated with check (public.is_allowed_user());

create policy ai_search_niches_update on public.ai_search_niches
  for update to authenticated using (public.is_allowed_user()) with check (public.is_allowed_user());

insert into public.ai_search_niches (name, queries) values
  ('Клининг', array['клининг', 'уборка квартир', 'уборка офисов', 'генеральная уборка', 'уборка после ремонта', 'чистка', 'мытьё полов', 'мытьё окон', 'химчистка мебели', 'клининговая компания']),
  ('Детейлинг', array['детейлинг', 'детейлинг центр', 'полировка кузова', 'керамика на авто', 'химчистка салона авто', 'оклейка плёнкой', 'антигравийная плёнка', 'предпродажная подготовка авто', 'нанокерамика', 'мойка премиум']),
  ('Автосервис', array['автосервис', 'ремонт автомобилей', 'диагностика авто', 'замена масла', 'шиномонтаж', 'кузовной ремонт', 'покраска авто', 'ремонт подвески', 'развал-схождение', 'СТО']),
  ('Стоматология', array['стоматология', 'стоматологическая клиника', 'имплантация зубов', 'лечение зубов', 'отбеливание зубов', 'брекеты', 'детская стоматология', 'протезирование зубов']),
  ('Салоны красоты', array['салон красоты', 'парикмахерская', 'маникюр', 'наращивание ресниц', 'косметология', 'барбершоп', 'бровист', 'эпиляция']),
  ('Ремонт квартир', array['ремонт квартир', 'отделка квартир', 'ремонт под ключ', 'дизайн интерьера', 'натяжные потолки', 'электромонтаж', 'укладка плитки', 'установка окон']),
  ('Фитнес', array['фитнес клуб', 'тренажёрный зал', 'йога студия', 'бассейн', 'персональный тренер', 'кроссфит', 'танцевальная студия']),
  ('Юридические услуги', array['юридические услуги', 'адвокат', 'юрист', 'банкротство физических лиц', 'регистрация ООО', 'арбитражные споры']);
