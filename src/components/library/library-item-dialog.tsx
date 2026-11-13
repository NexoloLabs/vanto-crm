"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/common/field"
import { SimpleSelect, type SelectOption } from "@/components/common/simple-select"
import { TEMPLATE_VARIABLES } from "@/lib/constants"

export interface LibraryItemValues {
  title: string
  category: string
  description?: string
  content: string
}

export function VariableChips({ onInsert }: { onInsert: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TEMPLATE_VARIABLES.map((v) => (
        <button
          key={v.key}
          type="button"
          title={v.label}
          onClick={() => onInsert(`{{${v.key}}}`)}
          className="rounded-md bg-accent px-1.5 py-0.5 font-mono text-[11px] text-primary transition hover:bg-primary hover:text-white"
        >
          {`{{${v.key}}}`}
        </button>
      ))}
    </div>
  )
}

export function LibraryItemDialog({
  open,
  onOpenChange,
  title,
  categories,
  initial,
  withDescription,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  categories: readonly SelectOption[]
  initial: LibraryItemValues | null
  withDescription?: boolean
  onSave: (values: LibraryItemValues) => Promise<void>
}) {
  const [values, setValues] = useState<LibraryItemValues>({ title: "", category: categories[0]!.value, content: "" })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({})
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    setValues(initial ?? { title: "", category: categories[0]!.value, description: "", content: "" })
    setErrors({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const insert = (token: string) => {
    const el = ref.current
    const start = el?.selectionStart ?? values.content.length
    const end = el?.selectionEnd ?? values.content.length
    const content = values.content.slice(0, start) + token + values.content.slice(end)
    setValues((v) => ({ ...v, content }))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!values.title.trim()) errs.title = "Укажите название"
    if (!values.content.trim()) errs.content = "Текст не может быть пустым"
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      await onSave({ ...values, title: values.title.trim() })
      toast.success("Сохранено")
      onOpenChange(false)
    } catch (err) {
      toast.error("Не удалось сохранить", { description: (err as Error).message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="flex max-h-[92vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-navy">{title}</DialogTitle>
          <DialogDescription>Переменные в двойных фигурных скобках заменяются данными компании.</DialogDescription>
        </DialogHeader>
        <form id="library-form" onSubmit={submit} className="-mx-1 grid flex-1 gap-4 overflow-y-auto px-1 sm:grid-cols-2">
          <Field label="Название *" error={errors.title}>
            <Input autoFocus value={values.title} onChange={(e) => setValues((v) => ({ ...v, title: e.target.value }))} />
          </Field>
          <Field label="Категория">
            <SimpleSelect value={values.category} onChange={(category) => setValues((v) => ({ ...v, category }))} options={categories} />
          </Field>
          {withDescription && (
            <Field label="Описание" className="sm:col-span-2">
              <Input
                value={values.description ?? ""}
                onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
                placeholder="Коротко: для чего этот промпт"
              />
            </Field>
          )}
          <Field label="Текст *" error={errors.content} className="sm:col-span-2">
            <Textarea
              ref={ref}
              rows={12}
              className="font-mono text-[13px]"
              value={values.content}
              onChange={(e) => setValues((v) => ({ ...v, content: e.target.value }))}
            />
          </Field>
          <div className="sm:col-span-2">
            <div className="mb-1.5 text-xs text-muted-foreground">Вставить переменную:</div>
            <VariableChips onInsert={insert} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={saving}>
            Отмена
          </Button>
          <Button type="submit" form="library-form" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
