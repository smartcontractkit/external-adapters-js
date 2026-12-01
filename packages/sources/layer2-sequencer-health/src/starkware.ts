import { Logger } from '@chainlink/ea-bootstrap'
import { Account, ec, InvokeFunctionResponse, PreConfirmedBlock, ResourceBoundsBN } from 'starknet'
import { DEFAULT_PRIVATE_KEY, ExtendedConfig, Networks } from './config'
import { race, retry } from './network'

// The health check sends a transaction with zero fee limits on purpose, so that
// the sequencer rejects it and the EA can confirm that the sequencer is online.
const ZERO_RESOURCE_BOUNDS: ResourceBoundsBN = {
  l1_gas: { max_amount: 0n, max_price_per_unit: 0n },
  l1_data_gas: { max_amount: 0n, max_price_per_unit: 0n },
  l2_gas: { max_amount: 0n, max_price_per_unit: 0n },
}

interface StarkwareState {
  lastBlockResponse: PreConfirmedBlock | null
  lastUpdated: number
  isSequencerHealthy: boolean
}

export const sendDummyStarkwareTransaction = async (config: ExtendedConfig): Promise<void> => {
  const starkKeyPub = ec.starkCurve.getStarkKey(DEFAULT_PRIVATE_KEY)
  const provider = config.starkwareConfig.provider
  const account = new Account({
    provider,
    address: config.starkwareConfig.dummyAccountAddress,
    signer: DEFAULT_PRIVATE_KEY,
  })

  // We send an empty transaction to Starknet and see if we get back an expected error.
  await race<InvokeFunctionResponse>({
    timeout: config.timeoutLimit,
    promise: account.execute(
      {
        contractAddress: config.starkwareConfig.dummyAccountAddress,
        entrypoint: 'initialize',
        calldata: [starkKeyPub, '0'],
      },
      { resourceBounds: ZERO_RESOURCE_BOUNDS },
    ),
    error: `Transaction receipt not received in ${config.timeoutLimit} milliseconds`,
  })
}

/**
 * The centralized Starkware sequencer is made up of two internal components.  The first is the gateway which is used to query the Sequencer state
 * and the batcher which adds transactions to the pending block and processes the pending block to add it into the L2 chain.  The
 * Sequencer is considered unhealthy if either of the components are down.
 *
 *  - The gateway is considered to be down if request to fetch pending block times out or if we get a 404
 *  - The batcher is considered to be down if we a new block has not been produced AND no new transactions have been added to the
 *  pending block within a given time interval.
 * status when fetching
 * @param networks
 * @returns true if Sequencer is healthy
 */
export const checkStarkwareSequencerPendingTransactions = (): ((
  config: ExtendedConfig,
) => Promise<boolean>) => {
  let state: StarkwareState = {
    lastUpdated: 0,
    isSequencerHealthy: true,
    lastBlockResponse: null,
  }
  return async (config: ExtendedConfig): Promise<boolean> => {
    const delta = config.deltaChain[Networks.Starkware]
    const currentTime = Date.now()
    if (state.lastUpdated > 0 && currentTime - state.lastUpdated < delta) {
      Logger.debug(
        `[starkware] Skipping check for Starkware Sequencer health as it has been less than ${delta} seconds since last check`,
      )
      return state.isSequencerHealthy
    }
    const { pendingBlockResponse } = await getPendingBlockFromGateway(config)
    if (!pendingBlockResponse) {
      state.isSequencerHealthy = false
      state.lastUpdated = currentTime
      return false
    }

    const isBatcherHealthy = checkBatcherHealthy(state.lastBlockResponse, pendingBlockResponse)
    state = {
      lastBlockResponse: pendingBlockResponse,
      lastUpdated: currentTime,
      isSequencerHealthy: isBatcherHealthy,
    }
    return isBatcherHealthy
  }
}

const getPendingBlockFromGateway = async (
  config: ExtendedConfig,
): Promise<{
  pendingBlockResponse: PreConfirmedBlock | null
}> => {
  let pendingBlockResponse = null
  try {
    pendingBlockResponse = await retry<PreConfirmedBlock>({
      promise: async () => config.starkwareConfig.provider.getBlock('pre_confirmed'),
      retryConfig: config.retryConfig,
    })
  } catch (e: any) {
    if (e.providerStatusCode === 504) {
      Logger.warn(
        `[starkware] Request to fetch pending block timed out.  Status Code: ${e.providerStatusCode}.  Sequencer: UNHEALTHY`,
      )
    } else {
      throw e
    }
  }
  return {
    pendingBlockResponse,
  }
}

// A pre-confirmed block has no parent_hash, so a new block is detected by its block_number.
const checkBatcherHealthy = (
  previousBlock: PreConfirmedBlock | null,
  currentBlock: PreConfirmedBlock,
): boolean => {
  if (!previousBlock) {
    return currentBlock.transactions.length > 0
  }
  if (currentBlock.block_number > previousBlock.block_number) {
    Logger.info(
      `[starkware] New pending Starkware block found with block number ${currentBlock.block_number}.  Sequencer: HEALTHY`,
    )
    return true
  }
  Logger.info(
    `[starkware] Pending Starkware block still has block number ${currentBlock.block_number}.  Checking to see if it is still processing transactions...`,
  )
  const hasNewTxns = currentBlock.transactions.length > previousBlock.transactions.length
  if (hasNewTxns) {
    Logger.info(`[starkware] Found new transactions in pending block.  Sequencer: HEALTHY`)
  } else {
    Logger.info(`[starkware] Did not find new transactions in pending block.  Sequencer: UNHEALTHY`)
  }
  return hasNewTxns
}
