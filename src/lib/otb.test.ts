import { describe, expect, it } from 'vitest'
import { analyzeGame } from '@/lib/analysis/analyzeGame'
import type { EngineEval } from '@/lib/analysis/types'
import {
  guessOpponent,
  guessSide,
  isOtbLink,
  otbGameLink,
  outcomeFromResult,
  parseOtbGame,
  resultFromOutcome,
  splitPgn,
  toRawGame,
} from './otb'

// What the Chess YOLO Vision camera writes: generic names, a time, a timestamp comment per move.
const CAMERA_PGN = `[Event "Casual Game"]
[Site "ESP32 chess reader"]
[Date "2026.10.17"]
[Round "?"]
[White "White"]
[Black "Black"]
[Result "*"]
[Time "11:28:26"]

1. e4 { [%ts 11:28:53] tier 1 } 1... e5 { [%ts 11:29:01] tier 1 } 2. Nf3 { [%ts 11:29:09] tier 1 } 2... Ke7 { [%ts 11:29:13] tier 1 } 3. d4 { [%ts 11:29:21] tier 1 } 3... exd4 { [%ts 11:29:37] tier 1 } *`

const NAMED_PGN = `[Event "Club night"]
[Date "2026.11.20"]
[White "Petrov"]
[Black "SakenEtAl"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1`

describe('reading board games', () => {
  it('splits a file holding several games', () => {
    const games = splitPgn(`${CAMERA_PGN}\n\n${NAMED_PGN}\n`)
    expect(games).toHaveLength(2)
    expect(games[1]).toContain('Qh4#')
    expect(splitPgn(CAMERA_PGN)).toHaveLength(1)
    expect(splitPgn('   ')).toHaveLength(0)
  })

  it('reads the camera PGN, comments and all', () => {
    const draft = parseOtbGame(CAMERA_PGN)
    expect(draft).not.toBeNull()
    expect(draft).toMatchObject({ white: 'White', black: 'Black', date: '2026-10-17', time: '11:28:26', result: '*', plies: 6 })
  })

  it('refuses text that is not a playable game', () => {
    expect(parseOtbGame('[White "a"]\n\n1. e5 *')).toBeNull()
  })

  it('finds the player when a header names them, and only then', () => {
    const named = parseOtbGame(NAMED_PGN)!
    expect(guessSide(named, 'sakenetal')).toBe('black')
    expect(guessOpponent(named, 'black')).toBe('Petrov')
    const camera = parseOtbGame(CAMERA_PGN)!
    expect(guessSide(camera, 'sakenetal')).toBeNull()
    expect(guessOpponent(camera, 'white')).toBe('') // "Black" says nothing about who it was
  })

  it('turns results into outcomes and back', () => {
    expect(outcomeFromResult('0-1', 'black')).toBe('win')
    expect(outcomeFromResult('1-0', 'black')).toBe('loss')
    expect(outcomeFromResult('*', 'white')).toBeNull()
    expect(resultFromOutcome('win', 'black')).toBe('0-1')
    expect(resultFromOutcome('loss', 'black')).toBe('1-0')
    expect(resultFromOutcome('draw', 'white')).toBe('1/2-1/2')
  })
})

describe('game identity', () => {
  it('gives the same game the same link, and different games different links', async () => {
    const a = await otbGameLink(parseOtbGame(CAMERA_PGN)!)
    const again = await otbGameLink(parseOtbGame(CAMERA_PGN.replace('"Black"', '"Someone"'))!)
    const other = await otbGameLink(parseOtbGame(NAMED_PGN)!)
    expect(a).toMatch(/^otb:[0-9a-f]{24}$/)
    expect(again).toBe(a) // names are not part of the identity: a corrected import replaces the row
    expect(other).not.toBe(a)
    expect(isOtbLink(a)).toBe(true)
    expect(isOtbLink('https://www.chess.com/game/live/1')).toBe(false)
  })
})

describe('analysing a board game', () => {
  it('judges the chosen side and stores it as an over-the-board game', async () => {
    const draft = parseOtbGame(CAMERA_PGN)!
    const link = await otbGameLink(draft)
    const raw = toRawGame(draft, { username: 'SakenEtAl', side: 'black', opponent: '', outcome: 'loss', link })
    expect(raw.white).toBe('OTB opponent')
    expect(raw.black).toBe('sakenetal')
    expect(raw.pgn).toContain('[Result "1-0"]')

    // A flat engine: every position equal. Enough to run the whole pipeline without Stockfish.
    const flat = async (): Promise<EngineEval> => ({ cp: 0, mate: null, mateForStm: null, bestMove: '' })
    const analysis = await analyzeGame(raw, 'sakenetal', flat)
    expect(analysis).not.toBeNull()
    expect(analysis).toMatchObject({
      username: 'sakenetal',
      color: 'black',
      opponent: 'OTB opponent',
      result: 'loss',
      timeClass: 'otb',
      gameLink: link,
      playedOn: '2026-10-17',
    })
  })
})
