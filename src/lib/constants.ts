export type Option<T extends string = string> = { value: T; label: string }

export const COMPANY_STATUSES = [
  { value: "new", label: "Новые", short: "Новые", color: "#3b82f6", from: "#3b6ff6", to: "#2f56e0", badge: "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/25" },
  { value: "analyzed", label: "Проанализированы", short: "Анализ", color: "#6366f1", from: "#6772f5", to: "#4f55e3", badge: "bg-indigo-50 text-indigo-700 ring-indigo-600/15 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25" },
  { value: "demo_ready", label: "Готова демонстрация", short: "Демо", color: "#8b5cf6", from: "#8a63f4", to: "#7046e6", badge: "bg-violet-50 text-violet-700 ring-violet-600/15 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/25" },
  { value: "first_message", label: "Первое сообщение", short: "Первое сообщение", color: "#a855f7", from: "#a35cf0", to: "#8b3fe0", badge: "bg-purple-50 text-purple-700 ring-purple-600/15 dark:bg-purple-500/15 dark:text-purple-300 dark:ring-purple-400/25" },
  { value: "follow_up", label: "Повторное сообщение", short: "Повторное", color: "#c026d3", from: "#bf4fd8", to: "#a336c4", badge: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/15 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:ring-fuchsia-400/25" },
  { value: "discussion", label: "Обсуждение", short: "Обсуждение", color: "#f59e0b", from: "#f6a23a", to: "#e9831b", badge: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25" },
  { value: "paid", label: "Оплачено", short: "Оплачено", color: "#10b981", from: "#22b07d", to: "#13945f", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25" },
  { value: "rejected", label: "Отказ", short: "Отказ", color: "#94a3b8", from: "#8792a8", to: "#6b7590", badge: "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25" },
  { value: "deferred", label: "Отложено", short: "Отложено", color: "#0e7490", from: "#0e7490", to: "#155e75", badge: "bg-cyan-50 text-cyan-800 ring-cyan-600/15 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-400/25" },
] as const

export type CompanyStatus = (typeof COMPANY_STATUSES)[number]["value"]

export const STATUS_MAP = Object.fromEntries(COMPANY_STATUSES.map((s) => [s.value, s])) as Record<
  CompanyStatus,
  (typeof COMPANY_STATUSES)[number]
>

/** Статусы, которые считаются «в работе» (контакт идёт, сделка не закрыта) */
export const IN_WORK_STATUSES: CompanyStatus[] = ["analyzed", "demo_ready", "first_message", "follow_up", "discussion"]
/** Статусы, в которых ждём ответа клиента */
export const AWAITING_STATUSES: CompanyStatus[] = ["first_message", "follow_up"]

export const DEMO_STATUSES = [
  { value: "none", label: "Нет" },
  { value: "in_progress", label: "Готовится" },
  { value: "ready", label: "Готова" },
  { value: "sent", label: "Отправлена" },
  { value: "done", label: "Проведена" },
] as const
export type DemoStatus = (typeof DEMO_STATUSES)[number]["value"]

export const PAID_STATUSES = [
  { value: "no", label: "Нет" },
  { value: "partial", label: "Частично" },
  { value: "yes", label: "Да" },
] as const
export type PaidStatus = (typeof PAID_STATUSES)[number]["value"]

export const TASK_CATEGORIES = [
  { value: "first_message", label: "Первое сообщение" },
  { value: "follow_up", label: "Повторное сообщение" },
  { value: "send_demo", label: "Отправить демонстрацию" },
  { value: "clarify_decision", label: "Уточнить решение" },
  { value: "discuss_price", label: "Обсудить цену" },
  { value: "grant_access", label: "Передать доступ" },
  { value: "get_payment", label: "Получить оплату" },
  { value: "other", label: "Другое" },
] as const

export const TASK_PRIORITIES = [
  { value: "low", label: "Низкий", className: "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25", dot: "bg-slate-400", weight: 0 },
  { value: "medium", label: "Средний", className: "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/25", dot: "bg-blue-500", weight: 1 },
  { value: "high", label: "Высокий", className: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25", dot: "bg-amber-500", weight: 2 },
  { value: "urgent", label: "Срочный", className: "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25", dot: "bg-rose-500", weight: 3 },
] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]["value"]

export const TASK_STATUSES = [
  { value: "todo", label: "К выполнению" },
  { value: "in_progress", label: "В процессе" },
  { value: "done", label: "Выполнена" },
] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]["value"]

export const PROMPT_CATEGORIES = [
  { value: "business_analysis", label: "Анализ бизнеса" },
  { value: "problems", label: "Поиск проблем" },
  { value: "automation", label: "Поиск автоматизаций" },
  { value: "proposal", label: "Коммерческие предложения" },
  { value: "personal_message", label: "Персональные сообщения" },
  { value: "competitors", label: "Анализ конкурентов" },
  { value: "objections", label: "Работа с возражениями" },
  { value: "demo", label: "Подготовка демонстраций" },
  { value: "lead_scoring", label: "Оценка перспективности" },
] as const

export const TEMPLATE_CATEGORIES = [
  { value: "first_message", label: "Первое сообщение" },
  { value: "follow_up", label: "Повторное сообщение" },
  { value: "demo", label: "Отправка демонстрации" },
  { value: "cooperation", label: "Предложение сотрудничества" },
  { value: "price", label: "Отправка цены" },
  { value: "objection", label: "Работа с возражениями" },
  { value: "reminder", label: "Напоминание" },
  { value: "after_agreement", label: "После согласия" },
  { value: "after_payment", label: "После оплаты" },
] as const

export const PRODUCT_CATEGORIES = [
  { value: "calculator", label: "Калькулятор" },
  { value: "form", label: "Форма заявки" },
  { value: "booking", label: "Онлайн-запись" },
  { value: "bot", label: "Telegram-бот" },
  { value: "landing", label: "Лендинг" },
  { value: "automation", label: "Автоматизация" },
  { value: "ai", label: "AI-ассистент" },
  { value: "crm", label: "CRM" },
  { value: "integration", label: "Интеграции" },
  { value: "funnel", label: "Воронки продаж" },
  { value: "other", label: "Другое" },
] as const

export const COMPLEXITY = [
  { value: "low", label: "Низкая", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25" },
  { value: "medium", label: "Средняя", className: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25" },
  { value: "high", label: "Высокая", className: "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25" },
] as const

export const PAYMENT_METHODS = ["Перевод", "Карта", "Счёт (безнал)", "Наличные", "СБП", "Другое"]

export const SCORE_CATEGORIES = [
  { min: 90, label: "Очень высокий приоритет", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25", color: "#10b981" },
  { min: 70, label: "Высокий приоритет", className: "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/25", color: "#3b82f6" },
  { min: 40, label: "Средний приоритет", className: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25", color: "#f59e0b" },
  { min: 0, label: "Низкий приоритет", className: "bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/25", color: "#94a3b8" },
] as const

export function scoreCategory(score: number | null | undefined) {
  if (score == null) return null
  return SCORE_CATEGORIES.find((c) => score >= c.min) ?? SCORE_CATEGORIES[3]
}

export const HISTORY_TYPES: Option[] = [
  { value: "company_created", label: "Создание компании" },
  { value: "company_updated", label: "Изменение компании" },
  { value: "company_deleted", label: "Удаление компании" },
  { value: "status_changed", label: "Изменение статуса" },
  { value: "price_changed", label: "Изменение цены" },
  { value: "response_received", label: "Получение ответа" },
  { value: "demo_created", label: "Демонстрация" },
  { value: "ai_analysis", label: "AI-анализ" },
  { value: "ai_score", label: "AI-оценка" },
  { value: "message_prepared", label: "Подготовка сообщения" },
  { value: "prompt_run", label: "Запуск промпта" },
  { value: "task_created", label: "Создание задачи" },
  { value: "task_completed", label: "Выполнение задачи" },
  { value: "task_deleted", label: "Удаление задачи" },
  { value: "payment_recorded", label: "Фиксация оплаты" },
  { value: "payment_deleted", label: "Удаление платежа" },
  { value: "product_created", label: "Создание продукта" },
  { value: "product_updated", label: "Изменение продукта" },
  { value: "product_deleted", label: "Удаление продукта" },
  { value: "prompt_created", label: "Создание промпта" },
  { value: "prompt_updated", label: "Изменение промпта" },
  { value: "prompt_deleted", label: "Удаление промпта" },
  { value: "template_created", label: "Создание шаблона" },
  { value: "template_updated", label: "Изменение шаблона" },
  { value: "template_deleted", label: "Удаление шаблона" },
  { value: "note", label: "Заметка" },
]

export const TEMPLATE_VARIABLES = [
  { key: "company_name", label: "Название компании" },
  { key: "niche", label: "Ниша" },
  { key: "city", label: "Город" },
  { key: "website", label: "Сайт / карточка" },
  { key: "observations", label: "Что заметил" },
  { key: "contact_person", label: "Кто принимает решение" },
  { key: "proposed_product", label: "Предлагаемый продукт" },
  { key: "problem", label: "Проблема" },
  { key: "price", label: "Цена" },
  { key: "demo_link", label: "Ссылка на демо" },
] as const

export function labelOf(list: readonly { value: string; label: string }[], value: string | null | undefined) {
  if (!value) return "—"
  return list.find((i) => i.value === value)?.label ?? value
}

export function toItems(list: readonly { value: string; label: string }[]) {
  return Object.fromEntries(list.map((i) => [i.value, i.label])) as Record<string, string>
}
