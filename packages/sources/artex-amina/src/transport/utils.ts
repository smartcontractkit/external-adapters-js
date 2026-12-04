import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'

export const AUM_DECIMALS = 4

/** Validates a non-negative share count with at most 4 dp and returns it unchanged. */
export const validateAum = (quantity: number, isin: string): number => {
  if (
    typeof quantity !== 'number' ||
    !Number.isFinite(quantity) ||
    quantity < 0 ||
    Number(quantity.toFixed(AUM_DECIMALS)) !== quantity
  ) {
    throw new AdapterError({
      statusCode: 502,
      message: `The provider returned an unusable quantity for ISIN ${isin}: ${quantity}`,
    })
  }

  return quantity
}
