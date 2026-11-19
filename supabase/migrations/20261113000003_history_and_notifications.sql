-- =====================================================================
-- Vanto CRM — автоматическая история действий и уведомления
-- События пишутся триггерами на стороне БД, поэтому ни одно изменение
-- не теряется, откуда бы оно ни пришло.
-- =====================================================================

create or replace function public.current_user_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    nullif(p.full_name, ''),
    nullif(au.display_name, ''),
    nullif(split_part(public.current_email(), '@', 1), ''),
    'Система'
  )
  from (select 1) d
  left join public.profiles p on p.id = auth.uid()
  left join public.allowed_users au on lower(au.email) = public.current_email();
$$;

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
    else coalesce(s, '—')
  end;
$$;

create or replace function public.log_event(
  p_action text,
  p_description text,
  p_company_id uuid default null,
  p_company_name text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.interaction_history (company_id, company_name, user_id, user_name, action_type, description, metadata)
  values (p_company_id, p_company_name, auth.uid(), public.current_user_name(), p_action, p_description, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

revoke all on function public.log_event(text, text, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Компании
-- ---------------------------------------------------------------------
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

drop trigger if exists companies_history on public.companies;
create trigger companies_history
  after insert or update or delete on public.companies
  for each row execute function public.companies_history();

-- ---------------------------------------------------------------------
-- Задачи
-- ---------------------------------------------------------------------
create or replace function public.tasks_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who text := public.current_user_name();
  cname text;
begin
  if tg_op = 'DELETE' then
    select name into cname from public.companies where id = old.company_id;
    perform public.log_event('task_deleted', who || ' удалил(а) задачу «' || old.title || '»', old.company_id, cname);
    return null;
  end if;

  select name into cname from public.companies where id = new.company_id;

  if tg_op = 'INSERT' then
    perform public.log_event('task_created', who || ' создал(а) задачу «' || new.title || '»', new.company_id, cname,
      jsonb_build_object('task_id', new.id));
    -- уведомление второму пользователю
    insert into public.notifications (user_id, type, title, body, link)
    select p.id, 'task', 'Новая задача: ' || new.title,
           who || coalesce(' · ' || cname, '') || coalesce(' · срок ' || to_char(new.due_date, 'DD.MM.YYYY'), ''),
           '/tasks'
    from public.profiles p
    join public.allowed_users au on lower(au.email) = lower(p.email) and au.is_active
    where p.id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
  elsif new.status = 'done' and old.status <> 'done' then
    perform public.log_event('task_completed', who || ' выполнил(а) задачу «' || new.title || '»', new.company_id, cname,
      jsonb_build_object('task_id', new.id));
  end if;
  return null;
end;
$$;

drop trigger if exists tasks_history on public.tasks;
create trigger tasks_history
  after insert or update or delete on public.tasks
  for each row execute function public.tasks_history();

-- ---------------------------------------------------------------------
-- Платежи
-- ---------------------------------------------------------------------
create or replace function public.payments_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who text := public.current_user_name();
  cname text;
begin
  if tg_op = 'INSERT' then
    select name into cname from public.companies where id = new.company_id;
    perform public.log_event('payment_recorded',
      who || ' зафиксировал(а) оплату ' || to_char(new.amount, 'FM999G999G990') || ' ₽', new.company_id, cname,
      jsonb_build_object('amount', new.amount, 'payment_id', new.id));
  elsif tg_op = 'DELETE' then
    select name into cname from public.companies where id = old.company_id;
    -- при каскадном удалении компании платёж не логируем отдельно
    if cname is null then
      return null;
    end if;
    perform public.log_event('payment_deleted',
      who || ' удалил(а) платёж ' || to_char(old.amount, 'FM999G999G990') || ' ₽', old.company_id, cname,
      jsonb_build_object('amount', old.amount));
  end if;
  return null;
end;
$$;

drop trigger if exists payments_history on public.payments;
create trigger payments_history
  after insert or delete on public.payments
  for each row execute function public.payments_history();

-- ---------------------------------------------------------------------
-- Продукты, промпты, шаблоны
-- ---------------------------------------------------------------------
create or replace function public.library_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who text := public.current_user_name();
  noun text;
  item_name text;
  action_prefix text;
begin
  noun := case tg_table_name when 'products' then 'продукт' when 'prompts' then 'промпт' else 'шаблон сообщения' end;
  action_prefix := case tg_table_name when 'products' then 'product' when 'prompts' then 'prompt' else 'template' end;

  if tg_op = 'DELETE' then
    item_name := coalesce(to_jsonb(old) ->> 'name', to_jsonb(old) ->> 'title');
    perform public.log_event(action_prefix || '_deleted', who || ' удалил(а) ' || noun || ' «' || item_name || '»');
    return null;
  end if;

  item_name := coalesce(to_jsonb(new) ->> 'name', to_jsonb(new) ->> 'title');

  if tg_op = 'INSERT' then
    perform public.log_event(action_prefix || '_created', who || ' создал(а) ' || noun || ' «' || item_name || '»');
  elsif (to_jsonb(new) - 'updated_at' - 'updated_by' - 'is_favorite') is distinct from (to_jsonb(old) - 'updated_at' - 'updated_by' - 'is_favorite') then
    perform public.log_event(action_prefix || '_updated', who || ' изменил(а) ' || noun || ' «' || item_name || '»');
  end if;
  return null;
end;
$$;

drop trigger if exists products_history on public.products;
create trigger products_history after insert or update or delete on public.products
  for each row execute function public.library_history();

drop trigger if exists prompts_history on public.prompts;
create trigger prompts_history after insert or update or delete on public.prompts
  for each row execute function public.library_history();

drop trigger if exists message_templates_history on public.message_templates;
create trigger message_templates_history after insert or update or delete on public.message_templates
  for each row execute function public.library_history();

-- ---------------------------------------------------------------------
-- AI-результаты
-- ---------------------------------------------------------------------
create or replace function public.analyses_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who text := public.current_user_name();
  cname text;
  what text;
  act text;
begin
  select name into cname from public.companies where id = new.company_id;
  case new.kind
    when 'business_analysis' then what := 'сохранил(а) AI-анализ бизнеса (версия ' || new.version || ')'; act := 'ai_analysis';
    when 'lead_score' then what := 'обновил(а) AI-оценку перспективности'; act := 'ai_score';
    when 'message' then what := 'подготовил(а) персональное сообщение'; act := 'message_prepared';
    when 'proposal' then what := 'подготовил(а) коммерческое предложение'; act := 'message_prepared';
    when 'objection' then what := 'подготовил(а) ответ на возражение'; act := 'message_prepared';
    else what := 'запустил(а) промпт «' || coalesce(new.title, 'без названия') || '»'; act := 'prompt_run';
  end case;
  perform public.log_event(act, who || ' ' || what, new.company_id, cname, jsonb_build_object('analysis_id', new.id));
  return null;
end;
$$;

drop trigger if exists analyses_history on public.business_analyses;
create trigger analyses_history after insert on public.business_analyses
  for each row execute function public.analyses_history();

-- ---------------------------------------------------------------------
-- Генерация напоминаний о задачах (вызывается клиентом при загрузке).
-- Идемпотентна благодаря dedupe_key.
-- ---------------------------------------------------------------------
create or replace function public.refresh_task_notifications()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted int;
  cfg jsonb;
begin
  if not public.is_allowed_user() then
    raise exception 'Доступ запрещён';
  end if;

  select value into cfg from public.app_settings where key = 'notifications';
  cfg := coalesce(cfg, '{}'::jsonb);

  with candidates as (
    select t.id, t.title, t.due_date, t.due_time, c.name as cname,
           case when t.due_date < current_date then 'overdue' else 'today' end as kind
    from public.tasks t
    left join public.companies c on c.id = t.company_id
    where t.status <> 'done'
      and t.due_date is not null
      and t.due_date <= current_date
      and (
        (t.due_date < current_date and coalesce((cfg ->> 'overdue_alerts')::boolean, true))
        or (t.due_date = current_date and coalesce((cfg ->> 'task_reminders')::boolean, true))
      )
  ), ins as (
    insert into public.notifications (user_id, type, title, body, link, dedupe_key)
    select auth.uid(),
           case when kind = 'overdue' then 'overdue' else 'reminder' end,
           case when kind = 'overdue' then 'Просрочена задача: ' else 'Задача на сегодня: ' end || title,
           coalesce(cname || ' · ', '') || to_char(due_date, 'DD.MM.YYYY') || coalesce(' ' || to_char(due_time, 'HH24:MI'), ''),
           '/tasks',
           kind || ':' || id::text || ':' || current_date::text
    from candidates
    on conflict do nothing
    returning 1
  )
  select count(*) into inserted from ins;
  return inserted;
end;
$$;

revoke all on function public.refresh_task_notifications() from public, anon;
grant execute on function public.refresh_task_notifications() to authenticated;

-- Ручная заметка в историю компании
create or replace function public.add_history_note(p_company_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cname text;
begin
  if not public.is_allowed_user() then
    raise exception 'Доступ запрещён';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'Заметка не может быть пустой';
  end if;
  select name into cname from public.companies where id = p_company_id;
  perform public.log_event('note', trim(p_note), p_company_id, cname, jsonb_build_object('manual', true));
end;
$$;

revoke all on function public.add_history_note(uuid, text) from public, anon;
grant execute on function public.add_history_note(uuid, text) to authenticated;

-- Realtime для совместной работы двух пользователей
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.companies, public.tasks, public.notifications, public.payments;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;
