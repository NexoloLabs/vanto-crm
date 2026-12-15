import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  cityLimit, editCityLimit, effectiveCityLimit, savedPhrases, selectCities, setRecommendations, validSearchLimit,
  type BulkSelection, type SearchCity, type SearchNiche,
} from "@/lib/company-search-plan"
import { formatPopulation, recommendedLimit } from "@/lib/company-search-cities"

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
  const { nicheIds, citySlugs, limit, individual, recommended } = selection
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
        <Label className="mb-1.5 min-h-7" htmlFor="bulk-limit">Результатов на нишу</Label>
        <Input type="number" id="bulk-limit" min={1} max={200} step={1} disabled={disabled}
          value={limit} aria-invalid={!validSearchLimit(limit)} onChange={(e) => update({ limit: e.target.value })} />
        <p className="mt-2 text-xs text-muted-foreground">
          От 1 до 200 новых компаний на одну нишу в одном городе, отдельно для каждого источника.
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox checked={individual} disabled={disabled}
            onCheckedChange={(checked) => update({ individual: checked === true })} />
          Разное количество по городам
        </label>
        {individual && (
          <>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <Checkbox checked={recommended} disabled={disabled}
                onCheckedChange={(checked) => onChange(setRecommendations(selection, checked === true))} />
              Использовать рекомендуемые значения
            </label>
            <p className="mt-2 text-xs text-muted-foreground">
              {recommended
                ? "При ручной правке галочка снимется. Остальные значения сохранятся."
                : "Подставить лимиты по населению для всех выбранных городов."}
            </p>
          </>
        )}
      </div>

      {individual && selectedCities.length > 0 && (
        <fieldset className="col-span-full min-w-0">
          <legend className="text-sm font-medium">Лимиты по городам · {selectedCities.length}</legend>
          <p id="city-limit-help" className="mt-1 mb-2 text-xs text-muted-foreground">
            Очистите поле, чтобы применить число из подсказки.
          </p>
          <div className="grid max-h-80 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-x-5 gap-y-2 overflow-y-auto rounded-lg border border-input p-3">
            {selectedCities.map((city) => {
              const [name, slug, , population] = city
              return (
                <div key={slug} className="flex items-center justify-between gap-2 text-sm">
                  <label className="min-w-0 wrap-anywhere" htmlFor={"limit-" + slug}>{name}</label>
                  <Input className="w-20 shrink-0 tabular-nums" type="number" min={1} max={200} step={1} disabled={disabled}
                    id={"limit-" + slug} aria-label={"Результатов на нишу: " + name}
                    aria-describedby="city-limit-help" placeholder={String(recommendedLimit(population))}
                    value={cityLimit(selection, slug)} aria-invalid={!validSearchLimit(effectiveCityLimit(selection, city))}
                    onChange={(e) => onChange(editCityLimit(selection, slug, e.target.value))} />
                </div>
              )
            })}
          </div>
        </fieldset>
      )}
    </div>
  )
}
