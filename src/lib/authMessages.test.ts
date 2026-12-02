import { describe, expect, it } from 'vitest'
import { friendlyAuthError, safeNextPath, signupRedirect } from './authMessages'

describe('auth messages', () => {
  it('says what happened instead of quoting the database', () => {
    expect(
      friendlyAuthError(
        new Error('duplicate key value violates unique constraint "profiles_chess_com_username_key"'),
        'x',
      ),
    ).toBe('That Chess.com username is already linked to another LEAK account.')
    expect(friendlyAuthError(new Error('Email not confirmed'), 'x')).toMatch(/Confirm your email first/)
    expect(friendlyAuthError(new Error('Invalid login credentials'), 'x')).toBe('Wrong email or password.')
    expect(friendlyAuthError(new Error('User already registered'), 'x')).toMatch(/Log in instead/)
    expect(
      friendlyAuthError(new Error('For security purposes, you can only request this after 42 seconds.'), 'x'),
    ).toMatch(/Wait a minute/)
  })

  it('keeps an unknown message and falls back when there is none', () => {
    expect(friendlyAuthError(new Error('Player not found on Chess.com'), 'x')).toBe('Player not found on Chess.com')
    expect(friendlyAuthError(null, 'Could not create the account')).toBe('Could not create the account')
  })
})

describe('where sign-in sends you', () => {
  it('only accepts a path on this site', () => {
    expect(safeNextPath('/analyze/sakenetal')).toBe('/analyze/sakenetal')
    expect(safeNextPath(null)).toBe('/')
    expect(safeNextPath('https://evil.example')).toBe('/')
    expect(safeNextPath('//evil.example')).toBe('/')
  })

  it('brings a new player back to their import page', () => {
    expect(signupRedirect('https://chess.jihbinluo.com', 'sakenetal')).toBe(
      'https://chess.jihbinluo.com/auth/callback?next=%2Fanalyze%2Fsakenetal',
    )
  })
})
