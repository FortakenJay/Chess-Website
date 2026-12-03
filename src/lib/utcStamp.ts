/** `2026-11-18 20:33` from any ISO time, read in UTC. Unparseable input comes back unchanged. */
export function formatUtcStamp(iso: string) {
  // Supabase sends `+00:00`; only a bare timestamp needs the Z (adding one to an offset made it invalid)
  const normalized = /(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return iso
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  const hh = String(date.getUTCHours()).padStart(2, '0')
  const mm = String(date.getUTCMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}
