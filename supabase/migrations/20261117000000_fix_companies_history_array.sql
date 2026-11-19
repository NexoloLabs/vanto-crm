-- =====================================================================
-- Fix: malformed array literal: "наблюдения"
-- В companies_history() использовалось `changed || 'строка'`: Postgres
-- пытался привести строковый литерал к text[] и падал при UPDATE компаний.
-- Заменяем на array_append() — однозначное добавление элемента в массив.
-- =====================================================================

create or replace function public.companies_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who text := public.current_user_name();
  changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    perform public.log_event('company_created', who || ' добавил(а) компанию «' || new.name || '»', new.id, new.name);
    return null;
  end if;

  if tg_op = 'DELETE' then
    perform public.log_event('company_deleted', who || ' удалил(а) компанию «' || old.name || '»', null, old.name,
      jsonb_build_object('company_id', old.id));
    return null;
  end if;

  -- UPDATE
  if new.status is distinct from old.status then
    perform public.log_event('status_changed',
      who || ' изменил(а) статус компании на «' || public.status_label(new.status) || '»',
      new.id, new.name, jsonb_build_object('from', old.status, 'to', new.status));
  end if;

  if new.proposed_price is distinct from old.proposed_price then
    perform public.log_event('price_changed',
      who || ' изменил(а) цену: ' || coalesce(to_char(old.proposed_price, 'FM999G999G990'), '—') || ' → ' ||
      coalesce(to_char(new.proposed_price, 'FM999G999G990'), '—') || ' ₽',
      new.id, new.name, jsonb_build_object('from', old.proposed_price, 'to', new.proposed_price));
  end if;

  if new.demo_status is distinct from old.demo_status and new.demo_status in ('ready', 'sent', 'done') then
    perform public.log_event('demo_created',
      who || ' отметил(а) демонстрацию: ' || case new.demo_status when 'ready' then 'готова' when 'sent' then 'отправлена' else 'проведена' end,
      new.id, new.name, jsonb_build_object('demo_status', new.demo_status));
  end if;

  if new.response is distinct from old.response and coalesce(new.response, '') <> '' then
    perform public.log_event('response_received',
      who || ' зафиксировал(а) ответ: «' || left(new.response, 140) || '»', new.id, new.name);
  end if;

  if new.name is distinct from old.name then changed := array_append(changed, 'название'); end if;
  if new.niche is distinct from old.niche then changed := array_append(changed, 'ниша'); end if;
  if new.city is distinct from old.city then changed := array_append(changed, 'город'); end if;
  if new.website is distinct from old.website then changed := array_append(changed, 'сайт'); end if;
  if new.contact is distinct from old.contact then changed := array_append(changed, 'контакт'); end if;
  if new.telegram is distinct from old.telegram then changed := array_append(changed, 'Telegram'); end if;
  if new.decision_maker is distinct from old.decision_maker then changed := array_append(changed, 'ЛПР'); end if;
  if new.observations is distinct from old.observations then changed := array_append(changed, 'наблюдения'); end if;
  if new.proposed_product is distinct from old.proposed_product then changed := array_append(changed, 'продукт'); end if;
  if new.first_message_date is distinct from old.first_message_date then changed := array_append(changed, 'дата первого сообщения'); end if;
  if new.follow_up_date is distinct from old.follow_up_date then changed := array_append(changed, 'дата повторного сообщения'); end if;
  if new.next_step is distinct from old.next_step or new.next_step_date is distinct from old.next_step_date then changed := array_append(changed, 'следующий шаг'); end if;
  if new.comment is distinct from old.comment then changed := array_append(changed, 'комментарий'); end if;
  if new.demo_link is distinct from old.demo_link then changed := array_append(changed, 'ссылка на демо'); end if;
  if new.description is distinct from old.description then changed := array_append(changed, 'описание'); end if;

  if array_length(changed, 1) > 0 then
    perform public.log_event('company_updated',
      who || ' изменил(а) компанию: ' || array_to_string(changed, ', '), new.id, new.name,
      jsonb_build_object('fields', to_jsonb(changed)));
  end if;

  return null;
end;
$$;
