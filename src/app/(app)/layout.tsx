import { requireUser } from "@/lib/auth"
import { AppProviders } from "@/components/providers/app-providers"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser()

  return (
    <AppProviders user={{ id: user.id, email: user.email, role: user.role, profile: user.profile }}>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </AppProviders>
  )
}
