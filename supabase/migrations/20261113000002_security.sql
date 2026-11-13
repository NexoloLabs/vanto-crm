-- =====================================================================
-- Vanto CRM — контроль доступа и Row Level Security
-- Доступ к данным есть только у активных пользователей из allowed_users.
-- =====================================================================

-- Текущий email из JWT (в нижнем регистре)
create or replace function public.current_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- Является ли текущий пользователь разрешённым и активным
create or replace function public.is_allowed_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
     and exists (
       select 1 from public.allowed_users au
       where lower(au.email) = public.current_email()
         and au.is_active
     );
$$;

-- Является ли текущий пользователь администратором
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
     and exists (
       select 1 from public.allowed_users au
       where lower(au.email) = public.current_email()
         and au.is_active
         and au.role = 'admin'
     );
$$;

-- Роль текущего пользователя (или null)
create or replace function public.current_role_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select au.role from public.allowed_users au
  where lower(au.email) = public.current_email() and au.is_active
  limit 1;
$$;

revoke all on function public.is_allowed_user() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.current_role_name() from public;
grant execute on function public.is_allowed_user() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.current_role_name() to authenticated;

-- Служебные функции не должны вызываться напрямую через API
revoke all on function public.recalc_company_payments(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Включаем RLS везде
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.allowed_users enable row level security;
alter table public.companies enable row level security;
alter table public.tasks enable row level security;
alter table public.prompts enable row level security;
alter table public.message_templates enable row level security;
alter table public.products enable row level security;
alter table public.business_analyses enable row level security;
alter table public.interaction_history enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.app_settings enable row level security;

-- Анонимным пользователям доступа нет вообще
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------
-- profiles: видны обоим пользователям CRM, менять можно только свой
-- ---------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (public.is_allowed_user());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (public.is_allowed_user() and id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------
-- allowed_users: читать могут оба, менять — только администратор
-- ---------------------------------------------------------------------
drop policy if exists allowed_users_select on public.allowed_users;
create policy allowed_users_select on public.allowed_users
  for select to authenticated
  using (public.is_allowed_user());

drop policy if exists allowed_users_admin_insert on public.allowed_users;
create policy allowed_users_admin_insert on public.allowed_users
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists allowed_users_admin_update on public.allowed_users;
create policy allowed_users_admin_update on public.allowed_users
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists allowed_users_admin_delete on public.allowed_users;
create policy allowed_users_admin_delete on public.allowed_users
  for delete to authenticated
  using (public.is_admin() and lower(email) <> public.current_email());

-- ---------------------------------------------------------------------
-- Рабочие таблицы: полный доступ для обоих разрешённых пользователей
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'companies', 'tasks', 'prompts', 'message_templates', 'products',
    'business_analyses', 'payments'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);

    execute format('create policy %I on public.%I for select to authenticated using (public.is_allowed_user())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_allowed_user())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_allowed_user()) with check (public.is_allowed_user())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_allowed_user())', t || '_delete', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- interaction_history: читают оба; добавлять можно только от своего имени;
-- изменять нельзя; удалять — только администратор.
-- ---------------------------------------------------------------------
drop policy if exists history_select on public.interaction_history;
create policy history_select on public.interaction_history
  for select to authenticated
  using (public.is_allowed_user());

drop policy if exists history_insert on public.interaction_history;
create policy history_insert on public.interaction_history
  for insert to authenticated
  with check (public.is_allowed_user() and user_id = auth.uid());

drop policy if exists history_delete on public.interaction_history;
create policy history_delete on public.interaction_history
  for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- notifications: каждый видит и меняет только свои
-- ---------------------------------------------------------------------
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (public.is_allowed_user() and user_id = auth.uid());

drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications
  for insert to authenticated
  with check (public.is_allowed_user());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update to authenticated
  using (public.is_allowed_user() and user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete to authenticated
  using (public.is_allowed_user() and user_id = auth.uid());

-- ---------------------------------------------------------------------
-- app_settings: читают оба; менять могут оба, кроме ключей с префиксом
-- "admin." (управление доступом/интеграциями) — только администратор.
-- ---------------------------------------------------------------------
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
  for select to authenticated
  using (public.is_allowed_user());

drop policy if exists app_settings_insert on public.app_settings;
create policy app_settings_insert on public.app_settings
  for insert to authenticated
  with check (public.is_allowed_user() and (key not like 'admin.%' or public.is_admin()));

drop policy if exists app_settings_update on public.app_settings;
create policy app_settings_update on public.app_settings
  for update to authenticated
  using (public.is_allowed_user() and (key not like 'admin.%' or public.is_admin()))
  with check (public.is_allowed_user() and (key not like 'admin.%' or public.is_admin()));

drop policy if exists app_settings_delete on public.app_settings;
create policy app_settings_delete on public.app_settings
  for delete to authenticated
  using (public.is_admin());
