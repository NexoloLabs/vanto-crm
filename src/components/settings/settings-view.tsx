"use client"

import { useEffect, useState, type ReactNode, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowDownToLine,
  Check,
  Database,
  Loader2,
  Monitor,
  Moon,
  Plug,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { PageHeader } from "@/components/common/page-header"
import { Pill } from "@/components/common/badges"
import { SimpleSelect } from "@/components/common/simple-select"
import { UserAvatar } from "@/components/common/user-avatar"
import { useCurrentUser } from "@/components/providers/app-providers"
import { useTheme } from "@/components/providers/theme-provider"
import type { Theme } from "@/components/providers/theme-provider"
import { COMPANY_FIELDS, displayValue } from "@/lib/company-fields"
import { useCompanies } from "@/lib/data/companies"
import { fetchAll } from "@/lib/data/fetch-all"
import {
  useAddAllowedUser,
  useAllowedUsers,
  useDeleteAllowedUser,
  useUpdateAllowedUser,
  useUpdateProfile,
} from "@/lib/data/library"
import { exportJSON, exportXLSX, stamp } from "@/lib/export"
import { createClient } from "@/lib/supabase/client"
import { DEFAULT_PARSER_ADDRESS, PARSER_ADDRESS_KEY, parserEndpoint } from "@/lib/parser-endpoint"
import { useLocalStorage } from "@/lib/use-local-storage"
import { cn } from "@/lib/utils"

const ROLES = [
  { value: "admin", label: "Администратор" },
  { value: "member", label: "Пользователь" },
] as const

const MAX_ACTIVE_USERS = 2

function Section({
  icon: Icon,
  title,
  description,
  actions,
  id,
  children,
}: {
  icon: LucideIcon
  title: string
  description?: string
  actions?: ReactNode
  id?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="vanto-card scroll-mt-24 p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-navy">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function SettingsView() {
  const user = useCurrentUser()
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader title="Настройки" description="Оформление, профиль, доступ к CRM и данные" />
      <div className="space-y-5">
        <AppearanceSection />
        <ProfileSection />
        <AccessSection isAdmin={user.role === "admin"} />
        <DataSection />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Оформление

const THEMES: { value: Theme; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "light", label: "Светлая", hint: "Всегда светлое оформление", icon: Sun },
  { value: "dark", label: "Тёмная", hint: "Всегда тёмное оформление", icon: Moon },
  { value: "system", label: "Как в системе", hint: "Следовать теме устройства", icon: Monitor },
]

function ThemePreview({ value }: { value: Theme }) {
  const bar = (dark: boolean, width: string) => (
    <span
      className="block h-1.5 rounded-full"
      style={{ width, background: dark ? "#39425f" : "#ccd2e6" }}
    />
  )
  const panel = (dark: boolean) => (
    <div className={cn("h-full flex-1 space-y-1.5 p-2", dark ? "bg-[#0c1020]" : "bg-[#f5f6fa]")}>
      <div
        className="h-3 w-2/3 rounded"
        style={{ background: dark ? "#242d49" : "#ffffff" }}
      />
      {bar(dark, "100%")}
      {bar(dark, "80%")}
      <div
        className="h-3 w-10 rounded-full"
        style={{ background: "#6b76ff" }}
      />
    </div>
  )
  if (value === "system") {
    return (
      <div className="flex h-16 overflow-hidden rounded-lg border border-border">
        {panel(false)}
        {panel(true)}
      </div>
    )
  }
  return (
    <div className={cn("flex h-16 overflow-hidden rounded-lg border", value === "dark" ? "border-[#2a3350]" : "border-border")}>
      {panel(value === "dark")}
    </div>
  )
}

function AppearanceSection() {
  const { theme, setTheme } = useTheme()
  return (
    <Section
      icon={Sun}
      title="Оформление"
      description="Тема применяется сразу и запоминается в этом браузере"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {THEMES.map((t) => {
          const active = theme === t.value
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => setTheme(t.value)}
              aria-pressed={active}
              className={cn(
                "relative rounded-xl border p-3 text-left transition",
                active
                  ? "border-primary bg-primary/5 ring-2 ring-primary/25"
                  : "hover:border-primary/40 hover:bg-muted/40"
              )}
            >
              <ThemePreview value={t.value} />
              <div className="mt-3 flex items-center gap-1.5 text-sm font-medium text-navy">
                <t.icon className="size-4" /> {t.label}
              </div>
              <div className="text-xs text-muted-foreground">{t.hint}</div>
              {active && (
                <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-3" />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------- Профиль

function ProfileSection() {
  const user = useCurrentUser()
  const router = useRouter()
  const update = useUpdateProfile()
  const [name, setName] = useState(user.profile.full_name ?? "")

  const dirty = name.trim() !== (user.profile.full_name ?? "")

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await update.mutateAsync({ id: user.id, full_name: name.trim() || null })
      toast.success("Имя обновлено")
      router.refresh()
    } catch (err) {
      toast.error("Не удалось сохранить", { description: err instanceof Error ? err.message : undefined })
    }
  }

  return (
    <Section icon={ShieldCheck} title="Профиль" description="Имя видно в интерфейсе и истории действий">
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar
          name={user.profile.full_name || user.email}
          src={user.profile.avatar_url}
          className="size-14"
        />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-navy">{user.profile.full_name || "Без имени"}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
          <div className="mt-1.5">
            <Pill className="bg-accent text-accent-foreground ring-primary/20">
              {user.role === "admin" ? "Администратор" : "Пользователь"}
            </Pill>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="grid gap-1.5">
          <label htmlFor="profile-name" className="text-[13px] font-medium text-navy">
            Отображаемое имя
          </label>
          <Input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Как к вам обращаться"
            className="h-10 bg-card"
            maxLength={80}
          />
        </div>
        <Button type="submit" className="h-10" disabled={!dirty || update.isPending}>
          {update.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Сохранить
        </Button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">
        Почта и аватар берутся из Google-аккаунта и изменить их здесь нельзя.
      </p>
    </Section>
  )
}

// ---------------------------------------------------------------- Доступ

function AccessSection({ isAdmin }: { isAdmin: boolean }) {
  const user = useCurrentUser()
  const { data: users, isLoading, error } = useAllowedUsers()
  const add = useAddAllowedUser()
  const update = useUpdateAllowedUser()
  const remove = useDeleteAllowedUser()
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"admin" | "member">("member")

  const activeCount = users?.filter((u) => u.is_active).length ?? 0
  const limitReached = activeCount >= MAX_ACTIVE_USERS

  async function addUser(e: React.FormEvent) {
    e.preventDefault()
    const value = email.trim().toLowerCase()
    if (!value) return
    try {
      await add.mutateAsync({ email: value, role })
      setEmail("")
      setRole("member")
      toast.success(`Доступ выдан: ${value}`)
    } catch (err) {
      toast.error("Не удалось добавить пользователя", {
        description: err instanceof Error ? err.message : undefined,
      })
    }
  }

  async function toggle(userId: string, next: boolean) {
    try {
      await update.mutateAsync({ id: userId, is_active: next })
      toast.success(next ? "Доступ включён" : "Доступ отключён")
    } catch (err) {
      toast.error("Не удалось изменить доступ", { description: err instanceof Error ? err.message : undefined })
    }
  }

  async function changeRole(userId: string, next: string) {
    if (next !== "admin" && next !== "member") return
    try {
      await update.mutateAsync({ id: userId, role: next })
      toast.success("Роль обновлена")
    } catch (err) {
      toast.error("Не удалось изменить роль", { description: err instanceof Error ? err.message : undefined })
    }
  }

  async function removeUser(userId: string, userEmail: string) {
    try {
      await remove.mutateAsync(userId)
      toast.success(`Доступ отозван: ${userEmail}`)
    } catch (err) {
      toast.error("Не удалось удалить пользователя", { description: err instanceof Error ? err.message : undefined })
    }
  }

  return (
    <Section
      icon={UserPlus}
      title="Доступ к CRM"
      description={
        isAdmin
          ? "Входить могут только эти Google-аккаунты. Не более двух активных пользователей."
          : "Список пользователей CRM. Управлять доступом может администратор."
      }
      actions={
        <Pill className="bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25">
          {activeCount} / {MAX_ACTIVE_USERS} активных
        </Pill>
      }
    >
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          Не удалось загрузить список: {error instanceof Error ? error.message : "неизвестная ошибка"}
        </p>
      ) : (
        <ul className="space-y-2">
          {(users ?? []).map((u) => {
            const isSelf = u.email.toLowerCase() === user.email.toLowerCase()
            return (
              <li
                key={u.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-xl border p-3",
                  u.is_active ? "bg-card" : "bg-muted/40"
                )}
              >
                <UserAvatar name={u.display_name ?? u.email} className="size-9" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 truncate text-sm font-medium text-navy">
                    {u.email}
                    {isSelf && <span className="text-xs font-normal text-muted-foreground">(вы)</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {u.is_active ? "Доступ разрешён" : "Доступ отключён"}
                  </div>
                </div>

                {isAdmin ? (
                  <span
                    className="w-full sm:w-40"
                    title={isSelf ? "Свою роль изменить нельзя — попросите второго администратора" : undefined}
                  >
                    <SimpleSelect
                      value={u.role}
                      onChange={(v) => changeRole(u.id, v)}
                      options={ROLES}
                      size="sm"
                      className="w-full"
                      disabled={isSelf || update.isPending}
                    />
                  </span>
                ) : (
                  <Pill className="bg-accent text-accent-foreground ring-primary/20">
                    {u.role === "admin" ? "Администратор" : "Пользователь"}
                  </Pill>
                )}

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={u.is_active}
                      disabled={isSelf || update.isPending}
                      onCheckedChange={(checked) => toggle(u.id, checked)}
                      aria-label={u.is_active ? "Отключить доступ" : "Включить доступ"}
                      title={isSelf ? "Нельзя отключить доступ самому себе" : undefined}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={isSelf || remove.isPending}
                      onClick={() => removeUser(u.id, u.email)}
                      aria-label={`Удалить ${u.email}`}
                      title={isSelf ? "Нельзя удалить самого себя" : "Удалить пользователя"}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {isAdmin && (
        <>
          <form onSubmit={addUser} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="google-почта@gmail.com"
              className="h-10 bg-card sm:flex-1"
              disabled={limitReached || add.isPending}
              required
            />
            <SimpleSelect
              value={role}
              onChange={(v) => setRole(v === "admin" ? "admin" : "member")}
              options={ROLES}
              className="h-10 sm:w-44"
              disabled={limitReached || add.isPending}
            />
            <Button type="submit" className="h-10" disabled={limitReached || add.isPending || !email.trim()}>
              {add.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
              Добавить
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            {limitReached
              ? "Достигнут лимит: чтобы добавить нового пользователя, сначала отключите или удалите одного из текущих."
              : `Можно добавить ещё ${MAX_ACTIVE_USERS - activeCount}. Изменения применяются при следующем входе.`}
          </p>
        </>
      )}
    </Section>
  )
}

// ---------------------------------------------------------------- Данные и интеграции

interface IntegrationItem {
  key: string
  label: string
  configured: boolean
  env: string[]
  optional?: boolean
}

const BACKUP_TABLES = [
  "companies",
  "tasks",
  "payments",
  "products",
  "prompts",
  "message_templates",
  "interaction_history",
] as const

function ParserAddressSetting() {
  const [address, setAddress] = useLocalStorage(PARSER_ADDRESS_KEY, DEFAULT_PARSER_ADDRESS)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState("")
  const value = draft ?? parserEndpoint(address) ?? address

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const endpoint = parserEndpoint(value)
    if (!endpoint) {
      setError("Введите полный адрес, начинающийся с http:// или https://, без логина, пароля и параметров.")
      return
    }
    setAddress(endpoint)
    setDraft(null)
    setError("")
    toast.success("Адрес локального парсера сохранён")
  }

  return (
    <form className="mb-5 rounded-lg border p-3" onSubmit={save} noValidate>
      <label htmlFor="settings-parser-address" className="text-sm font-medium text-navy">Адрес локального парсера</label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <Input
          id="settings-parser-address"
          className="min-w-0 flex-1 basis-64"
          type="url"
          value={value}
          placeholder={DEFAULT_PARSER_ADDRESS}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "settings-parser-help settings-parser-error" : "settings-parser-help"}
          onChange={event => {
            setDraft(event.target.value)
            setError("")
          }}
        />
        <Button type="submit" variant="outline"><Save className="size-4" /> Сохранить адрес</Button>
      </div>
      <p id="settings-parser-help" className="mt-2 text-xs text-muted-foreground">
        Используется в «Поиск компаний» и «Скачать данные». Сохраняется в этом браузере.
      </p>
      {error && <p id="settings-parser-error" role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </form>
  )
}

function DataSection() {
  const companies = useCompanies()
  const [busy, setBusy] = useState<"json" | "xlsx" | null>(null)
  const [integrations, setIntegrations] = useState<IntegrationItem[] | null>(null)

  useEffect(() => {
    let alive = true
    fetch("/api/integrations")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { items?: IntegrationItem[] }) => {
        if (alive) setIntegrations(data.items ?? [])
      })
      .catch(() => {
        if (alive) setIntegrations([])
      })
    return () => {
      alive = false
    }
  }, [])

  async function backupJSON() {
    setBusy("json")
    try {
      const sb = createClient()
      const data: Record<string, unknown> = { exported_at: new Date().toISOString() }
      for (const table of BACKUP_TABLES) {
        data[table] = await fetchAll((from, to) => sb.from(table).select("*").range(from, to))
      }
      exportJSON(data, `vanto-backup_${stamp()}.json`)
      toast.success("Резервная копия скачана")
    } catch (err) {
      toast.error("Ошибка экспорта", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setBusy(null)
    }
  }

  async function exportCompanies() {
    const list = companies.data ?? []
    if (list.length === 0) {
      toast.error("Нет компаний для экспорта")
      return
    }
    setBusy("xlsx")
    try {
      const rows = list.map((c) =>
        Object.fromEntries(COMPANY_FIELDS.map((f) => [f.label, displayValue(c, f)]))
      )
      await exportXLSX([{ name: "Компании", rows }], `vanto-companies_${stamp()}`)
      toast.success(`Экспортировано компаний: ${list.length}`)
    } catch (err) {
      toast.error("Ошибка экспорта", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Section icon={Database} title="Данные и интеграции" description="Резервная копия CRM и состояние подключений" id="integrations">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-10 bg-card" onClick={backupJSON} disabled={busy !== null}>
          {busy === "json" ? <Loader2 className="size-4 animate-spin" /> : <ArrowDownToLine className="size-4" />}
          Резервная копия (JSON)
        </Button>
        <Button variant="outline" className="h-10 bg-card" onClick={exportCompanies} disabled={busy !== null}>
          {busy === "xlsx" ? <Loader2 className="size-4 animate-spin" /> : <ArrowDownToLine className="size-4" />}
          Компании в Excel
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Копия включает компании, задачи, платежи, продукты, промпты, шаблоны и историю действий.
      </p>

      <div id="connections" className="mt-5 scroll-mt-24 border-t pt-4">
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          <Plug className="size-3.5" /> Подключения
        </h3>
        <ParserAddressSetting />
        {integrations === null ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : integrations.length === 0 ? (
          <p className="text-sm text-muted-foreground">Не удалось получить состояние интеграций.</p>
        ) : (
          <ul className="divide-y">
            {integrations.map((it) => (
              <li key={it.key} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm text-navy">{it.label}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{it.env.join(" · ")}</div>
                </div>
                <Pill
                  className={cn(
                    "shrink-0",
                    it.configured
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25"
                      : "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25"
                  )}
                >
                  {it.configured ? "Настроено" : it.optional ? "Необязательно" : "Не задано"}
                </Pill>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Значения секретов не отображаются — только факт настройки. Ключи задаются в <code>.env</code>.
        </p>
      </div>
    </Section>
  )
}
