import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import { CRM_NAME } from "@/lib/brand"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ThemeProvider, themeScript } from "@/components/providers/theme-provider"
import { AppToaster } from "@/components/providers/app-toaster"
import "./globals.css"

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
})

export const metadata: Metadata = {
  title: { default: CRM_NAME, template: "%s · " + CRM_NAME },
  applicationName: CRM_NAME,
  description: CRM_NAME + " — CRM для продажи цифровых решений малому бизнесу",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1020" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" suppressHydrationWarning className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ThemeProvider>
          <TooltipProvider delay={200}>{children}</TooltipProvider>
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
