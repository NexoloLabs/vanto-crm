alter table public.companies
  drop constraint companies_status_check,
  add constraint companies_status_check
    check (status in ('new', 'analyzed', 'demo_ready', 'first_message', 'follow_up', 'discussion', 'paid', 'rejected', 'deferred'));

create or replace function public.status_label(s text)
returns text
language sql
immutable
as $$
  select case s
    when 'new' then 'Новые'
    when 'analyzed' then 'Проанализированы'
    when 'demo_ready' then 'Готова демонстрация'
    when 'first_message' then 'Первое сообщение'
    when 'follow_up' then 'Повторное сообщение'
    when 'discussion' then 'Обсуждение'
    when 'paid' then 'Оплачено'
    when 'rejected' then 'Отказ'
    when 'deferred' then 'Отложено'
    else coalesce(s, '—')
  end;
$$;
