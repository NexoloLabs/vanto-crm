"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Analysis, BusinessAnalysisResult, LeadScoreData } from "@/lib/types"

export interface AIStatus {
  configured: boolean
  model: string | null
  baseUrl: string | null
  webSearch: boolean
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`)
  return data
}

export function useAIStatus() {
  return useQuery({
    queryKey: ["ai-status"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await fetch("/api/ai/status")
      if (!res.ok) throw new Error(`Ошибка ${res.status}`)
      return (await res.json()) as AIStatus
    },
  })
}

export function useRunAnalysis() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { companyId: string; webSearch?: boolean; extra?: string }) =>
      post<{ analysis: Analysis<BusinessAnalysisResult> }>("/api/ai/analyze", body),
    onSuccess: (_d, { companyId }) => {
      qc.invalidateQueries({ queryKey: ["analyses"] })
      qc.invalidateQueries({ queryKey: ["companies", companyId] })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useRunScore() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { companyId: string }) => post<{ score: LeadScoreData }>("/api/ai/score", body),
    onSuccess: (_d, { companyId }) => {
      qc.invalidateQueries({ queryKey: ["companies"] })
      qc.invalidateQueries({ queryKey: ["companies", companyId] })
      qc.invalidateQueries({ queryKey: ["analyses"] })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}

export function useGenerate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      kind: "prompt_run" | "message" | "proposal" | "objection"
      companyId?: string | null
      prompt: string
      title?: string
      save?: boolean
    }) => post<{ text: string; model: string; analysis: Analysis | null }>("/api/ai/generate", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["analyses"] })
      qc.invalidateQueries({ queryKey: ["history"] })
    },
  })
}
