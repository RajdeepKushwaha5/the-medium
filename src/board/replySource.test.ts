import { describe, expect, it } from 'vitest'
import { replySourceChip } from './replySource.ts'

describe('replySourceChip (R9.4)', () => {
  it('says smart replies when the switch is on, the network is up, and nothing has failed', () => {
    expect(replySourceChip({ cloudOn: true, online: true, lastRequestOk: true })).toEqual({ id: 'smart', text: 'Smart replies' })
  })

  it('says smart replies before the first request has been made', () => {
    expect(replySourceChip({ cloudOn: true, online: true, lastRequestOk: null }).id).toBe('smart')
  })

  it('says the switch is off, whatever the network and the last request', () => {
    for (const online of [true, false]) {
      for (const lastRequestOk of [true, false, null]) {
        expect(replySourceChip({ cloudOn: false, online, lastRequestOk })).toEqual({ id: 'off', text: 'Offline replies: switch is off' })
      }
    }
  })

  it('says there is no network when the switch is on and the browser is offline', () => {
    for (const lastRequestOk of [true, false, null]) {
      expect(replySourceChip({ cloudOn: true, online: false, lastRequestOk })).toEqual({ id: 'network', text: 'Offline replies: no network' })
    }
  })

  it('says smart replies are unavailable when online and the last request returned nothing', () => {
    expect(replySourceChip({ cloudOn: true, online: true, lastRequestOk: false })).toEqual({
      id: 'unavailable',
      text: 'Offline replies: smart replies unavailable',
    })
  })

  it('covers every combination with one of the four chips', () => {
    const ids = new Set<string>()
    for (const cloudOn of [true, false]) {
      for (const online of [true, false]) {
        for (const lastRequestOk of [true, false, null]) {
          ids.add(replySourceChip({ cloudOn, online, lastRequestOk }).id)
        }
      }
    }
    expect([...ids].sort()).toEqual(['network', 'off', 'smart', 'unavailable'])
  })
})
