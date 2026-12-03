import { describe, expect, it } from 'vitest'
import { formatUtcStamp } from './utcStamp'

describe('formatUtcStamp', () => {
  it('reads the +00:00 offset Supabase sends', () => {
    expect(formatUtcStamp('2026-11-18T20:33:23.007+00:00')).toBe('2026-11-18 20:33')
  })
  it('treats a bare timestamp as UTC', () => {
    expect(formatUtcStamp('2026-11-18T20:33:23')).toBe('2026-11-18 20:33')
  })
  it('converts another offset to UTC', () => {
    expect(formatUtcStamp('2026-11-18T12:33:00-08:00')).toBe('2026-11-18 20:33')
  })
  it('returns junk unchanged', () => {
    expect(formatUtcStamp('soon')).toBe('soon')
  })
})
