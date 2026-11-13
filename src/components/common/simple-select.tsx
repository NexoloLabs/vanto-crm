"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export interface SelectOption {
  value: string
  label: string
}

/** Обёртка над Base UI Select: список опций, строковое значение, пустая строка = не выбрано */
export function SimpleSelect({
  value,
  onChange,
  options,
  placeholder = "Выберите…",
  className,
  allowEmpty,
  emptyLabel = "Не выбрано",
  disabled,
  size,
  id,
}: {
  value: string | null | undefined
  onChange: (value: string) => void
  options: readonly SelectOption[]
  placeholder?: string
  className?: string
  allowEmpty?: boolean
  emptyLabel?: string
  disabled?: boolean
  size?: "sm" | "default"
  id?: string
}) {
  const items = [...(allowEmpty ? [{ value: "", label: emptyLabel }] : []), ...options]
  const map = Object.fromEntries(items.map((o) => [o.value, o.label]))
  const current = value ?? ""
  return (
    <Select
      items={map}
      value={current === "" && !allowEmpty ? null : current}
      onValueChange={(v) => onChange((v as string | null) ?? "")}
      disabled={disabled}
    >
      <SelectTrigger id={id} size={size} className={cn("w-full bg-white", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-80">
        {items.map((o) => (
          <SelectItem key={o.value || "__empty"} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
