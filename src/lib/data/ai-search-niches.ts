"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { fetchAll, unwrap } from "./fetch-all"

type SearchNiche = {
  id: number
  name: string
  queries: string[]
}

type SaveNicheInput =
  | { name: string }
  | { id: number; name: string }
  | { id: number; queries: string[] }

const queryKey = ["ai_search_niches"] as const

export function useSearchNiches() {
  return useQuery({
    queryKey,
    queryFn: () => {
      const supabase = createClient()
      return fetchAll<SearchNiche>((from, to) =>
        supabase.from("ai_search_niches").select("id, name, queries").order("id").range(from, to)
      )
    },
  })
}

export function useSaveSearchNiche() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: SaveNicheInput) => {
      const table = createClient().from("ai_search_niches")
      if ("id" in input) {
        const { id, ...values } = input
        return unwrap(await table.update(values).eq("id", id).select("id, name, queries").single()) as SearchNiche
      }
      return unwrap(await table.insert(input).select("id, name, queries").single()) as SearchNiche
    },
    onSuccess: async (saved) => {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<SearchNiche[]>(queryKey, (niches = []) =>
        niches.some((niche) => niche.id === saved.id)
          ? niches.map((niche) => niche.id === saved.id ? saved : niche)
          : [...niches, saved]
      )
      void queryClient.invalidateQueries({ queryKey })
    },
  })
}
