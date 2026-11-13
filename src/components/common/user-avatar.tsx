import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { initials } from "@/lib/format"
import { cn } from "@/lib/utils"

export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string | null | undefined
  src?: string | null
  className?: string
}) {
  return (
    <Avatar className={cn("size-9", className)}>
      {src && <AvatarImage src={src} alt={name ?? ""} referrerPolicy="no-referrer" />}
      <AvatarFallback className="vanto-gradient text-xs font-semibold text-white">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}
