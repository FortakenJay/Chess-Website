import { describe, expect, it } from 'vitest'
import type { Tables } from './supabase/database.types'
import { buildPlayerReport, clubUsernames, discordMessages, drillUrl, inWeek, lastWeek } from './weeklyReport'

const MONDAY = new Date(Date.UTC(2026, 11, 7, 15)) // Mon 7 Dec 2026, the cron's hour

function game(played_on: string, extra: Partial<Tables<'games'>> = {}): Tables<'games'> {
  return {
    played_on,
    time_class: 'blitz',
    phase_stats: {
      opening: { total: 10, blunder: 0, mistake: 0, inaccuracy: 0 },
      middlegame: { total: 20, blunder: 3, mistake: 2, inaccuracy: 1 },
      endgame: { total: 4, blunder: 0, mistake: 0, inaccuracy: 0 },
    },
    ...extra,
  } as unknown as Tables<'games'>
}

function blunder(played_on: string, motif: string): Tables<'flagged_positions'> {
  return { played_on, classification: 'blunder', motif, phase: 'middlegame' } as unknown as Tables<'flagged_positions'>
}

describe('the week', () => {
  it('is the seven days before the run, today left out', () => {
    expect(lastWeek(MONDAY)).toEqual({ start: '2026-11-30', end: '2026-12-06' })
    const week = lastWeek(MONDAY)
    expect(inWeek('2026-11-30', week)).toBe(true)
    expect(inWeek('2026-12-06', week)).toBe(true)
    expect(inWeek('2026-12-07', week)).toBe(false)
    expect(inWeek('2026-11-29', week)).toBe(false)
  })
})

describe('a player report', () => {
  const week = lastWeek(MONDAY)
  it('names the leak from this week only, and counts board games', () => {
    const games = [game('2026-12-01'), game('2026-12-02', { time_class: 'otb' }), game('2026-11-01')]
    const positions = [blunder('2026-12-01', 'fork'), blunder('2026-12-02', 'fork'), blunder('2026-12-02', 'pin')]
    const report = buildPlayerReport('sakenetal', games, positions, week)
    expect(report.games).toBe(2)
    expect(report.boardGames).toBe(1)
    expect(report.headline?.phase).toBe('middlegame')
    expect(report.headline?.topMotif).toBe('fork')
    expect(report.drillUrl).toBe('https://chess.jihbinluo.com/drill/sakenetal?order=worst&phase=middlegame&motif=fork')
  })

  it('has no headline in a week without games', () => {
    const report = buildPlayerReport('petrov', [game('2026-10-01')], [], week)
    expect(report.games).toBe(0)
    expect(report.headline).toBeNull()
    expect(drillUrl('petrov', null)).toBe('https://chess.jihbinluo.com/drill/petrov?order=worst')
  })
})

describe('the Discord message', () => {
  const week = lastWeek(MONDAY)
  it('lists active players first, names the quiet ones, and never pings anyone', () => {
    const active = buildPlayerReport('sakenetal', [game('2026-12-01')], [blunder('2026-12-01', 'fork')], week)
    const quiet = buildPlayerReport('pet_rov', [], [], week)
    const [message, ...rest] = discordMessages([quiet, active], week)
    expect(rest).toHaveLength(0)
    expect(message.allowed_mentions).toEqual({ parse: [] })
    expect(message.content).toMatch(/^\*\*Leak report · Nov 30 to Dec 6\*\*/)
    expect(message.content).toContain('**sakenetal** · 1 game')
    expect(message.content).toContain('Middlegame is where it breaks: 25% of moves there are blunders or mistakes. The tactic behind the most blunders: fork (100%).')
    expect(message.content).toContain('<https://chess.jihbinluo.com/drill/sakenetal?order=worst&phase=middlegame&motif=fork>')
    expect(message.content).toContain('No games this week: pet\\_rov.') // underscores escaped, not italics
  })

  it("splits past Discord's 2,000-character limit", () => {
    const many = Array.from({ length: 40 }, (_, i) =>
      buildPlayerReport(`player${i}`, [game('2026-12-01')], [blunder('2026-12-01', 'fork')], week),
    )
    const messages = discordMessages(many, week)
    expect(messages.length).toBeGreaterThan(1)
    for (const m of messages) expect(m.content.length).toBeLessThanOrEqual(2000)
    expect(messages.map((m) => m.content).join('\n')).toContain('player39')
  })
})

describe('who is in the club', () => {
  it('reads a comma or space separated list', () => {
    expect(clubUsernames(' SakenEtAl, petrov  petrov,')).toEqual(['sakenetal', 'petrov'])
    expect(clubUsernames(undefined)).toEqual([])
  })
})
