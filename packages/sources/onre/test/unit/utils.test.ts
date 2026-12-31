import { parseDateToTimestamp, sanityCheckData } from '../../src/transport/utils'

describe('onre utils', () => {
  it('parses valid dates', () => {
    expect(parseDateToTimestamp('06/14/2025')).toBe(Date.UTC(2025, 5, 14))
  })

  it('rejects rollover and malformed dates', () => {
    expect(parseDateToTimestamp('02/31/2025')).toBeNull()
    expect(parseDateToTimestamp('13/01/2025')).toBeNull()
    expect(parseDateToTimestamp('not-a-date')).toBeNull()
    expect(parseDateToTimestamp('6/14/25')).toBeNull()
  })

  it('requires finite non-empty numeric values', () => {
    expect(
      sanityCheckData({
        net_asset_value_date: 1,
        net_asset_value: '2.01',
        assets_under_management: '100',
        fund_name: 'x',
        fund_id: 1,
      }),
    ).toBe(true)
    expect(
      sanityCheckData({
        net_asset_value_date: 1,
        net_asset_value: '',
        assets_under_management: '100',
        fund_name: 'x',
        fund_id: 1,
      }),
    ).toBe(false)
    expect(
      sanityCheckData({
        net_asset_value_date: 1,
        net_asset_value: 'NaN',
        assets_under_management: '100',
        fund_name: 'x',
        fund_id: 1,
      }),
    ).toBe(false)
    expect(sanityCheckData(undefined)).toBe(false)
  })
})
