import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  cityLimit, effectiveCityLimit, savedPhrases, selectCities, validSearchLimit,
  type BulkSelection, type SearchCity, type SearchNiche,
} from "@/lib/company-search-plan"
import { formatPopulation, LIMIT_GUIDE, recommendedLimit } from "@/lib/company-search-cities"

type Props = {
  cities: SearchCity[]
  niches: SearchNiche[]
  selection: BulkSelection
  onChange: (selection: BulkSelection) => void
  disabled: boolean
  loading: boolean
}

function toggle<T>(values: T[], id: T, checked: boolean) {
  return checked ? [...values, id] : values.filter((value) => value !== id)
}

export function BulkSearchFields({ cities, niches, selection, onChange, disabled, loading }: Props) {
  const { nicheIds, citySlugs, limit, individual, overrides } = selection
  const options = niches.map(({ id, name, queries }) => ({ id, name, count: savedPhrases(queries).length }))
  const availableIds = options.filter(({ count }) => count).map(({ id }) => id)
  const selectedCities = cities.filter(([, slug]) => citySlugs.includes(slug))
  const allNiches = availableIds.length > 0 && availableIds.every((id) => nicheIds.includes(id))
  const allCities = selectedCities.length === cities.length
  const update = (patch: Partial<BulkSelection>) => onChange({ ...selection, ...patch })

  return (
    <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
      <fieldset className="min-w-0">
        <legend className="sr-only">Ниши</legend>
        <div className="mb-1.5 flex items-center justify-between gap-2 text-sm font-medium">
          Ниши · {nicheIds.length}
          <Button size="sm" variant="ghost" disabled={disabled || !availableIds.length}
            onClick={() => update({ nicheIds: allNiches ? [] : availableIds })}>
            {allNiches ? "Снять выбор" : "Все ниши"}
          </Button>
        </div>
        <div className="max-h-56 overflow-y-auto rounded-lg border border-input divide-y divide-border/60">
          {options.map(({ id, name, count }) => (
            <label key={id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted/50 has-data-checked:bg-accent/65">
              <Checkbox checked={nicheIds.includes(id)} disabled={disabled || !count} aria-label={name}
                onCheckedChange={(checked) => update({ nicheIds: toggle(nicheIds, id, checked === true) })} />
              <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
              <span className="text-xs text-muted-foreground">{count ? "Фраз: " + count : "Нет запросов"}</span>
            </label>
          ))}
          {!options.length && <p className="p-3 text-sm text-muted-foreground">{loading ? "Загрузка…" : "Нет доступных ниш."}</p>}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Используются сохранённые запросы. Отредактировать их можно в обычном поиске.
        </p>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="sr-only">Города</legend>
        <div className="mb-1.5 flex items-center justify-between gap-2 text-sm font-medium">
          Города · {selectedCities.length}
          <Button size="sm" variant="ghost" disabled={disabled}
            onClick={() => onChange(selectCities(selection, allCities ? [] : cities.map(([, slug]) => slug)))}>
            {allCities ? "Снять выбор" : "Все города"}
          </Button>
        </div>
        <div className="max-h-56 overflow-y-auto rounded-lg border border-input divide-y divide-border/60">
          {cities.map(([name, slug, zone, population]) => (
            <label key={slug} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted/50 has-data-checked:bg-accent/65">
              <Checkbox aria-label={name} checked={citySlugs.includes(slug)} disabled={disabled}
                onCheckedChange={(checked) => onChange(selectCities(selection, toggle(citySlugs, slug, checked === true)))} />
              <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {zone} · {formatPopulation(population)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="min-w-0 md:col-span-2 xl:col-span-1">
        <Label className="mb-1.5 min-h-7" htmlFor="bulk-limit">Результатов на запрос</Label>
        <Input type="number" id="bulk-limit" min={1} max={200} step={1} disabled={disabled}
          value={limit} aria-invalid={!validSearchLimit(limit)} onChange={(e) => update({ limit: e.target.value })} />
        <p className="mt-2 text-xs text-muted-foreground">
          От 1 до 200 новых компаний на каждую фразу в каждом источнике.
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox checked={individual} disabled={disabled}
            onCheckedChange={(checked) => update({ individual: checked === true, overrides: {} })} />
          Разное количество по городам
        </label>
        {individual && (
          <div className="mt-2">
            <details className="mb-2 rounded-lg border border-input px-3 py-2 text-xs">
              <summary className="cursor-pointer font-medium">Ориентиры по населению</summary>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                {LIMIT_GUIDE.map(({ range, limit }) => (
                  <div key={range} className="flex items-center justify-between gap-1">
                    <dt className="text-muted-foreground">{range}</dt>
                    <dd className="font-medium tabular-nums">{limit}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-muted-foreground">
                Это стартовый лимит на одну фразу в одном источнике, а не прогноз числа компаний.
                Для узкой ниши начните с меньшего. Население: Росстат, 01.01.2025.
              </p>
            </details>
            {selectedCities.length ? (
              <>
                <p id="city-limit-help" className="mb-2 text-xs text-muted-foreground">
                  Сначала у всех городов общий лимит. Введите свой или очистите поле, чтобы
                  применить число из подсказки. Оба варианта не зависят от общего лимита.
                </p>
                <div className="max-h-48 overflow-y-auto rounded-lg border border-input divide-y divide-border/60">
                  {selectedCities.map((city) => {
                    const [name, slug, , population] = city
                    const value = cityLimit(selection, slug)
                    return (
                      <div key={slug} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                        <label className="min-w-0 wrap-anywhere" htmlFor={"limit-" + slug}>{name}</label>
                        <Input className="w-24 shrink-0" type="number" min={1} max={200} step={1} disabled={disabled}
                          id={"limit-" + slug} aria-label={"Результатов на запрос: " + name}
                          aria-describedby="city-limit-help" placeholder={String(recommendedLimit(population))}
                          value={value} aria-invalid={!validSearchLimit(effectiveCityLimit(selection, city))}
                          onChange={(e) => update({ overrides: { ...overrides, [slug]: e.target.value } })} />
                      </div>
                    )
                  })}
                </div>
              </>
            ) : <p className="text-xs text-muted-foreground">Выберите города, чтобы задать им свои значения.</p>}
          </div>
        )}
      </div>
    </div>
  )
}
