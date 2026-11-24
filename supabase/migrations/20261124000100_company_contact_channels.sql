alter table public.companies
  add column email text,
  add column vk text,
  add column whatsapp text,
  add column viber text,
  add column max text,
  add column instagram text,
  add column other_socials text;

with extracted as (
  select id,
    nullif(btrim(substring(observations from '(?in)^Email:[[:blank:]]*([^\r\n]+)')), '') as email,
    nullif(btrim(substring(observations from '(?in)^VK:[[:blank:]]*([^\r\n]+)')), '') as vk,
    nullif(btrim(substring(observations from '(?in)^WhatsApp:[[:blank:]]*([^\r\n]+)')), '') as whatsapp,
    nullif(btrim(substring(observations from '(?in)^Viber:[[:blank:]]*([^\r\n]+)')), '') as viber,
    nullif(btrim(substring(observations from '(?in)^MAX:[[:blank:]]*([^\r\n]+)')), '') as max,
    nullif(btrim(substring(observations from '(?in)^Instagram:[[:blank:]]*([^\r\n]+)')), '') as instagram,
    nullif(btrim(substring(observations from '(?in)^Другое:[[:blank:]]*([^\r\n]+)')), '') as other_socials
  from public.companies
  where observations ~* '(?n)^(Email|VK|WhatsApp|Viber|MAX|Instagram|Другое):'
)
update public.companies c
set email = e.email, vk = e.vk, whatsapp = e.whatsapp,
    viber = coalesce(e.viber, substring(e.other_socials from '(?i)((?:https?://(?:[a-z0-9.-]+\.)?viber\.com/|viber://)[^;[:space:]]*)')),
    max = coalesce(e.max, substring(e.other_socials from '(?i)(https?://(?:[a-z0-9.-]+\.)?max\.ru/[^;[:space:]]*)')),
    instagram = e.instagram, other_socials = e.other_socials
from extracted e
where c.id = e.id;
