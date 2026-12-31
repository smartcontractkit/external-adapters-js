import { FundNavDataWithTimestamp } from './nav'

export function parseDateToTimestamp(dateString: string): number | null {
  if (typeof dateString !== 'string') return null
  const parts = dateString.split('/')
  if (parts.length !== 3) return null
  const [month, day, year] = parts.map(Number)

  if (
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(year) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    year < 1970 ||
    year > 9999
  ) {
    return null
  }

  const timestamp = Date.UTC(year, month - 1, day, 0, 0, 0)
  const date = new Date(timestamp)
  if (
    !Number.isFinite(timestamp) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return timestamp
}

const isFiniteNumericString = (value: unknown): boolean => {
  if (typeof value !== 'string' || value.trim() === '') return false
  return Number.isFinite(Number(value))
}

export function sanityCheckData(data: FundNavDataWithTimestamp | undefined) {
  if (!data) return false
  return (
    Number.isFinite(data.net_asset_value_date) &&
    isFiniteNumericString(data.net_asset_value) &&
    isFiniteNumericString(data.assets_under_management)
  )
}
