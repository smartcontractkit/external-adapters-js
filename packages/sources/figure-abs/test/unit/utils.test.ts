import { parsePositive } from '../../src/transport/utils'

describe('parsePositive', () => {
  it.each([
    [98.682, 98.682],
    ['98.682', 98.682],
    ['0.969890538', 0.969890538],
    [171.31275978, 171.31275978],
  ])('parses %p', (value, expected) => {
    expect(parsePositive(value)).toBe(expected)
  })

  it.each([
    ['empty string', ''],
    ['whitespace', '  '],
    ['null', null],
    ['undefined', undefined],
    ['zero', 0],
    ['zero string', '0'],
    ['negative', -1],
    ['non-numeric string', 'abc'],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['boolean', true],
    ['array', [1]],
    ['object', {}],
  ])('rejects %s', (_name, value) => {
    expect(parsePositive(value)).toBeUndefined()
  })
})
