import { contactHref, toHref } from "./format"

export const ADDITIONAL_CONTACTS = [
  { key: "email", label: "Email" },
  { key: "vk", label: "VK" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "viber", label: "Viber" },
  { key: "max", label: "MAX" },
  { key: "instagram", label: "Instagram" },
  { key: "other_socials", label: "Другие соцсети" },
] as const

export type AdditionalContact = (typeof ADDITIONAL_CONTACTS)[number]["key"]

export function splitContacts(value?: string | null) {
  return value?.split(";").map((item) => item.trim()).filter(Boolean) ?? []
}

export function companyContactHref(channel: AdditionalContact, value: string) {
  if (channel === "email") return contactHref(value)
  if (channel === "viber" && /^viber:\/\/(?:chat|add)(?:\?|$)/i.test(value)) return value
  return toHref(value)
}
