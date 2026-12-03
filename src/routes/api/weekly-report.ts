import { createFileRoute } from '@tanstack/react-router'
import { errorMessage } from '@/lib/errorMessage'
import { fetchAllRows } from '@/lib/persist'
import { getServiceClient } from '@/lib/supabase/admin'
import { buildPlayerReport, clubUsernames, discordMessages, lastWeek, SITE_URL } from '@/lib/weeklyReport'

/**
 * Weekly leak report to a Discord channel (Vercel cron, Mondays). Off until both are set:
 *   CLUB_USERNAMES       the players to report on, comma separated (who agreed to be in it)
 *   DISCORD_WEBHOOK_URL  the channel's webhook (Discord: channel settings → Integrations → Webhooks)
 * `?dry=1` returns the messages without posting them, to check one first.
 */
export const Route = createFileRoute('/api/weekly-report')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const auth = request.headers.get('authorization') ?? ''
        const secret = process.env.CRON_SECRET
        if (!secret || auth !== `Bearer ${secret}`) {
          return Response.json({ error: 'unauthorized' }, { status: 401 })
        }

        const players = clubUsernames(process.env.CLUB_USERNAMES)
        if (players.length === 0) {
          return Response.json({ ok: true, skipped: 'CLUB_USERNAMES is empty: no one to report on' })
        }
        const dry = url.searchParams.get('dry') === '1'
        const webhook = process.env.DISCORD_WEBHOOK_URL
        if (!dry && !webhook) {
          return Response.json({ ok: true, skipped: 'DISCORD_WEBHOOK_URL is not set' })
        }

        try {
          const supabase = getServiceClient()
          const week = lastWeek()
          const site = process.env.SITE_URL || SITE_URL
          const reports = []
          for (const username of players) {
            const games = await fetchAllRows((from, to) =>
              supabase
                .from('games')
                .select('*')
                .eq('username', username)
                .gte('played_on', week.start)
                .lte('played_on', week.end)
                .range(from, to),
            )
            const positions = await fetchAllRows((from, to) =>
              supabase
                .from('flagged_positions')
                .select('*')
                .eq('username', username)
                .gte('played_on', week.start)
                .lte('played_on', week.end)
                .range(from, to),
            )
            reports.push(buildPlayerReport(username, games, positions, week, site))
          }
          const messages = discordMessages(reports, week)
          if (dry) return Response.json({ ok: true, dry: true, week, messages })

          for (const body of messages) {
            const response = await fetch(webhook as string, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            })
            if (!response.ok) {
              return Response.json(
                { error: `Discord answered ${response.status}`, detail: (await response.text()).slice(0, 300) },
                { status: 502 },
              )
            }
          }
          return Response.json({ ok: true, week, posted: messages.length, players: reports.length })
        } catch (error) {
          return Response.json({ error: errorMessage(error) }, { status: 500 })
        }
      },
    },
  },
})
