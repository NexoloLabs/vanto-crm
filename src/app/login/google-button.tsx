"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M12 6.6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 8.3 2.5 5 4.7 3.1 7.3l3.2 2.4c.8-1.8 2.9-3.1 5.7-3.1z" />
      <path fill="#4285F4" d="M21 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1.1 2.4-2.3 3.1l3.1 2.4c1.8-1.7 2.7-4.2 2.7-7.8z" />
      <path fill="#FBBC05" d="M6.3 14.3c-.2-.7-.4-1.4-.4-2.3s.1-1.6.4-2.3L3.1 7.3C2.4 8.7 2 10.3 2 12s.4 3.3 1.1 4.7l3.2-2.4z" />
      <path fill="#34A853" d="M12 21.5c2.6 0 4.8-.9 6.3-2.4l-3.1-2.4c-.8.6-1.9 1-3.2 1-2.5 0-4.6-1.7-5.4-4l-3.2 2.4c1.6 3.2 4.9 5.4 8.6 5.4z" />
    </svg>
  )
}

export function GoogleButton({ next }: { next?: string }) {
  const [loading, setLoading] = useState(false)

  async function signIn() {
    setLoading(true)
    try {
      const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || window.location.origin
      const redirectTo = new URL("/auth/callback", base)
      if (next) redirectTo.searchParams.set("next", next)
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectTo.toString(),
          queryParams: { prompt: "select_account" },
        },
      })
      if (error) throw error
    } catch (e) {
      setLoading(false)
      toast.error("Не удалось начать вход через Google", {
        description: e instanceof Error ? e.message : undefined,
      })
    }
  }

  return (
    <Button
      onClick={signIn}
      disabled={loading}
      variant="outline"
      className="h-12 w-full gap-3 rounded-xl border-border bg-white text-[15px] font-semibold text-navy shadow-(--shadow-card) hover:bg-muted"
    >
      {loading ? <Loader2 className="size-5 animate-spin" /> : <GoogleIcon />}
      Продолжить с Google
    </Button>
  )
}
