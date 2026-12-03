import type { Motif } from '@/lib/analysis/types'
import { OTB_TIME_CLASS } from '@/lib/otb'
import { headlineFrom, MOTIF_LABEL, PHASE_LABEL, sumPhaseStats, type Headline } from '@/lib/stats'
import type { Tables } from '@/lib/supabase/database.types'

/**
 * The weekly leak report a chess club gets in Discord: for each player, the games of the last seven
 * days, where they leaked, and a link to drill exactly that. Built from the same numbers as Results.
 */

export const SITE_URL = 'https://chess.jihbinluo.com'
const DISCORD_LIMIT = 2000

export type Week = { start: string; end: string }

export type PlayerReport = {
  username: string
  games: number
  boardGames: number
  headline: Headline | null
  drillUrl: string
}

const DAY_MS = 86_400_000

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10)
}

/** The seven days before `now` (UTC), today left out: a Monday run reports Monday to Sunday. */
export function lastWeek(now = new Date()): Week {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return { start: isoDay(new Date(today - 7 * DAY_MS)), end: isoDay(new Date(today - DAY_MS)) }
}

export function inWeek(day: string | null | undefined, week: Week) {
  const key = (day ?? '').slice(0, 10)
  return key >= week.start && key <= week.end
}

export function drillUrl(username: string, headline: Headline | null, site = SITE_URL) {
  const params = new URLSearchParams({ order: 'worst' })
  if (headline) params.set('phase', headline.phase)
  if (headline?.topMotif) params.set('motif', headline.topMotif)
  return `${site}/drill/${encodeURIComponent(username)}?${params.toString()}`
}

export function buildPlayerReport(
  username: string,
  games: Tables<'games'>[],
  positions: Tables<'flagged_positions'>[],
  week: Week,
  site = SITE_URL,
): PlayerReport {
  const weekGames = games.filter((game) => inWeek(game.played_on, week))
  const weekPositions = positions.filter((position) => inWeek(position.played_on, week))
  const headline = weekGames.length ? headlineFrom(sumPhaseStats(weekGames), weekPositions) : null
  return {
    username,
    games: weekGames.length,
    boardGames: weekGames.filter((game) => game.time_class === OTB_TIME_CLASS).length,
    headline,
    drillUrl: drillUrl(username, headline, site),
  }
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

function shortDate(iso: string) {
  const [, month, day] = iso.split('-').map(Number)
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${names[(month ?? 1) - 1]} ${day}`
}

/** Discord markdown: escape what would turn a username into formatting. */
function safe(text: string) {
  return text.replace(/([\\*_~`|>])/g, '\\$1')
}

function playerBlock(report: PlayerReport): string {
  const head = `**${safe(report.username)}** · ${plural(report.games, 'game')}${
    report.boardGames ? ` (${report.boardGames} over the board)` : ''
  }`
  const h = report.headline
  if (!h) return `${head}\nToo few moves to name a leak yet.`
  const motif = h.topMotif ? (MOTIF_LABEL[h.topMotif as Motif] ?? h.topMotif).toLowerCase() : null
  const line = `${PHASE_LABEL[h.phase]} is where it breaks: ${h.errorPct}% of moves there are blunders or mistakes.${
    motif ? ` The tactic behind the most blunders: ${motif} (${h.motifShare}%).` : ''
  }`
  return `${head}\n${line}\nDrill it: <${report.drillUrl}>`
}

/**
 * Discord webhook bodies, one per message (Discord caps a message at 2,000 characters). Mentions
 * are switched off, so a username can never ping anyone.
 */
export function discordMessages(reports: PlayerReport[], week: Week): Array<{ content: string; allowed_mentions: { parse: never[] }; username: string }> {
  const active = reports.filter((r) => r.games > 0).sort((a, b) => b.games - a.games)
  const quiet = reports.filter((r) => r.games === 0).map((r) => safe(r.username))
  const title = `**Leak report · ${shortDate(week.start)} to ${shortDate(week.end)}**`
  const blocks = active.map(playerBlock)
  if (quiet.length) blocks.push(`No games this week: ${quiet.join(', ')}.`)
  if (!active.length && !quiet.length) blocks.push('No players to report on.')

  const messages: string[] = []
  let current = title
  for (const block of blocks) {
    const next = `${current}\n\n${block}`
    if (next.length > DISCORD_LIMIT && current !== title) {
      messages.push(current)
      current = block
    } else {
      current = next
    }
  }
  messages.push(current)
  return messages.map((content) => ({
    username: 'LEAK',
    content: content.slice(0, DISCORD_LIMIT),
    allowed_mentions: { parse: [] },
  }))
}

/** CLUB_USERNAMES="sakenetal, petrov" → ["sakenetal", "petrov"]. */
export function clubUsernames(raw: string | undefined): string[] {
  return [...new Set((raw ?? '').split(/[\s,]+/).map((name) => name.trim().toLowerCase()).filter(Boolean))]
}
