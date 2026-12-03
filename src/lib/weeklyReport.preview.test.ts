import { describe, expect, it } from 'vitest'
import type { Tables } from './supabase/database.types'
import { buildPlayerReport, discordMessages } from './weeklyReport'

// One real week from the live database (sakenetal, 9 to 15 Nov 2026): the per-phase totals of its
// 14 games and the motifs of its 9 tagged blunders, trimmed to the fields the report reads.
const PHASES: Array<[number, number, number, number]> = [
  // opening total, opening blunders+mistakes, middlegame total, middlegame blunders+mistakes
  [10, 2, 22, 1], [10, 1, 3, 0], [10, 1, 34, 5], [10, 0, 0, 0], [1, 0, 0, 0], [10, 0, 18, 3], [7, 2, 0, 0],
  [10, 0, 40, 8], [10, 0, 8, 0], [10, 0, 13, 2], [10, 1, 2, 0], [10, 0, 32, 2], [10, 0, 10, 0], [9, 1, 0, 0],
]
const BLUNDER_MOTIFS = ['fork', 'missed_hanging_piece', 'discovered_attack', 'missed_hanging_piece', 'missed_pin',
  'missed_pin', 'missed_discovered_attack', 'missed_hanging_piece', null]

describe('a real week', () => {
  it('reads as the Discord message the club would get', () => {
    const games = PHASES.map(([ot, ob, mt, mb]) => ({
      played_on: '2026-11-11',
      time_class: 'blitz',
      phase_stats: {
        opening: { total: ot, blunder: ob, mistake: 0, inaccuracy: 0 },
        middlegame: { total: mt, blunder: mb, mistake: 0, inaccuracy: 0 },
        endgame: { total: 0, blunder: 0, mistake: 0, inaccuracy: 0 },
      },
    })) as unknown as Tables<'games'>[]
    const positions = BLUNDER_MOTIFS.map((motif) => ({
      played_on: '2026-11-11',
      classification: 'blunder',
      motif,
    })) as unknown as Tables<'flagged_positions'>[]
    const week = { start: '2026-11-09', end: '2026-11-15' }
    const [message] = discordMessages([buildPlayerReport('sakenetal', games, positions, week)], week)
    expect(message.content).toBe(
      [
        '**Leak report · Nov 9 to Nov 15**',
        '',
        '**sakenetal** · 14 games',
        'Middlegame is where it breaks: 11.5% of moves there are blunders or mistakes. The tactic behind the most blunders: missed hanging win (37.5%).',
        'Drill it: <https://chess.jihbinluo.com/drill/sakenetal?order=worst&phase=middlegame&motif=missed_hanging_piece>',
      ].join('\n'),
    )
  })
})
