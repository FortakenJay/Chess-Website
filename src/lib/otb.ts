import { Chess } from 'chess.js'
import type { RawGame } from '@/lib/analysis/analyzeGame'

/**
 * Over-the-board games: PGNs from a real board (the Chess YOLO Vision camera writes them to
 * `exports/game_*.pgn`), or any PGN a player has. They are analysed like Chess.com games and stored
 * in the same tables, told apart by `time_class = 'otb'` and a `game_link` that starts with `otb:`.
 */

export const OTB_TIME_CLASS = 'otb'
export const OTB_LINK_PREFIX = 'otb:'
export const MIN_PLIES = 4
export const DEFAULT_OPPONENT = 'OTB opponent'

export type PgnResult = '1-0' | '0-1' | '1/2-1/2' | '*'
export type Side = 'white' | 'black'
export type Outcome = 'win' | 'loss' | 'draw'

export type OtbDraft = {
  /** The game as read, before any header is changed. */
  pgn: string
  white: string
  black: string
  /** YYYY-MM-DD, or null when the PGN has no usable date. */
  date: string | null
  /** HH:MM:SS, or null. The camera writes one; most other PGNs do not. */
  time: string | null
  result: PgnResult
  plies: number
  /** Moves in SAN, used for the game's identity. */
  sans: string[]
}

const GENERIC_NAMES = new Set(['', '?', 'white', 'black', 'player', 'unknown', 'me', 'you'])

/** Names a camera or a blank PGN fills in ("White", "?"), which say nothing about who played. */
export function isGenericName(name: string) {
  return GENERIC_NAMES.has(name.trim().toLowerCase())
}

/** Split text holding one or more PGN games into one string per game. */
export function splitPgn(text: string): string[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const games: string[] = []
  let current: string[] = []
  let sawMoves = false
  for (const line of lines) {
    const isHeader = /^\s*\[\w+\s+"/.test(line)
    if (isHeader && sawMoves) {
      games.push(current.join('\n').trim())
      current = []
      sawMoves = false
    }
    if (!isHeader && line.trim()) sawMoves = true
    current.push(line)
  }
  const last = current.join('\n').trim()
  if (last) games.push(last)
  return games.filter((game) => game.length > 0)
}

function header(headers: Record<string, string>, key: string) {
  return (headers[key] ?? '').trim()
}

function isoDate(raw: string): string | null {
  const iso = raw.replace(/\./g, '-')
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null
}

/** Read one PGN game. Null when chess.js cannot play the moves. */
export function parseOtbGame(pgn: string): OtbDraft | null {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return null
  }
  const headers = chess.getHeaders()
  const result = header(headers, 'Result')
  const time = header(headers, 'Time') || header(headers, 'UTCTime')
  return {
    pgn,
    white: header(headers, 'White'),
    black: header(headers, 'Black'),
    date: isoDate(header(headers, 'Date') || header(headers, 'UTCDate')),
    time: /^\d{2}:\d{2}:\d{2}$/.test(time) ? time : null,
    result: result === '1-0' || result === '0-1' || result === '1/2-1/2' ? result : '*',
    plies: chess.history().length,
    sans: chess.history(),
  }
}

/** The player's side when a header already names them. */
export function guessSide(draft: OtbDraft, username: string): Side | null {
  const user = username.trim().toLowerCase()
  if (draft.white.toLowerCase() === user) return 'white'
  if (draft.black.toLowerCase() === user) return 'black'
  return null
}

/** The other player's name, unless the PGN only says "White" or "Black". */
export function guessOpponent(draft: OtbDraft, side: Side | null): string {
  if (!side) return ''
  const name = side === 'white' ? draft.black : draft.white
  return isGenericName(name) ? '' : name
}

export function outcomeFromResult(result: PgnResult, side: Side): Outcome | null {
  if (result === '1/2-1/2') return 'draw'
  if (result === '1-0') return side === 'white' ? 'win' : 'loss'
  if (result === '0-1') return side === 'black' ? 'win' : 'loss'
  return null
}

export function resultFromOutcome(outcome: Outcome, side: Side): Exclude<PgnResult, '*'> {
  if (outcome === 'draw') return '1/2-1/2'
  const whiteWon = (outcome === 'win') === (side === 'white')
  return whiteWon ? '1-0' : '0-1'
}

async function sha256Hex(text: string) {
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * A stable identity for a board game: the same PGN gives the same link, so importing it twice
 * updates one row instead of adding a second. Side, opponent and result are not part of it, so
 * fixing them and importing again replaces the old analysis.
 */
export async function otbGameLink(draft: OtbDraft): Promise<string> {
  const key = `${draft.date ?? ''}|${draft.time ?? ''}|${draft.sans.join(' ')}`
  return `${OTB_LINK_PREFIX}${(await sha256Hex(key)).slice(0, 24)}`
}

export function isOtbLink(link: string | null | undefined) {
  return Boolean(link?.startsWith(OTB_LINK_PREFIX))
}

function endTimeOf(draft: OtbDraft, now = new Date()): number {
  if (!draft.date) return Math.floor(now.getTime() / 1000)
  // Local wall time: the board and the player are in the same room. Noon when there is no time,
  // so a date never slides to the day before or after.
  const ms = Date.parse(`${draft.date}T${draft.time ?? '12:00:00'}`)
  return Number.isNaN(ms) ? Math.floor(now.getTime() / 1000) : Math.floor(ms / 1000)
}

/**
 * The game as the analyser expects it: the player's name on their side (that is how it knows whose
 * moves to judge), the opponent's on the other, and a decided result.
 */
export function toRawGame(
  draft: OtbDraft,
  input: { username: string; side: Side; opponent: string; outcome: Outcome; link: string },
): RawGame {
  const chess = new Chess()
  chess.loadPgn(draft.pgn)
  const user = input.username.trim().toLowerCase()
  const opponent = input.opponent.trim() || DEFAULT_OPPONENT
  const white = input.side === 'white' ? user : opponent
  const black = input.side === 'white' ? opponent : user
  const result = resultFromOutcome(input.outcome, input.side)
  chess.setHeader('White', white)
  chess.setHeader('Black', black)
  chess.setHeader('Result', result)
  if (draft.date) chess.setHeader('Date', draft.date.replace(/-/g, '.'))
  const whiteResult = result === '1-0' ? 'win' : result === '0-1' ? 'checkmated' : 'agreed'
  const blackResult = result === '0-1' ? 'win' : result === '1-0' ? 'checkmated' : 'agreed'
  return {
    pgn: chess.pgn(),
    url: input.link,
    endTime: endTimeOf(draft),
    white,
    black,
    whiteResult,
    blackResult,
    timeClass: OTB_TIME_CLASS,
  }
}
