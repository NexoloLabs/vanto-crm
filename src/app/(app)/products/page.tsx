import type { Metadata } from "next"
import { ProductsView } from "@/components/products/products-view"

export const metadata: Metadata = { title: "Каталог продуктов" }

export default function ProductsPage() {
  return <ProductsView />
}
