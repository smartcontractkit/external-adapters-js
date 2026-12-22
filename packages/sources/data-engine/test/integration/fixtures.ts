import { MockWebsocketServer } from '@chainlink/external-adapter-framework/util/testing-utils'
import nock from 'nock'

export const mockTwapResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/twap', { feedId: '0x0003', windowSeconds: 30 })
    .reply(200, {
      result: '64640960000000000000000',
      feedId: '0x0003',
      samples: 30,
      decimals: 18,
      windowStartTs: 1699999970,
      windowEndTs: 1700000000,
      effectiveWindowStartTs: 1699999971,
      effectiveWindowEndTs: 1699999997,
    })
    .persist()

export const mockTwapResponseWithEndTs = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/twap', { feedId: '0x0003', windowSeconds: 30, endTs: 1730000000 })
    .reply(200, {
      result: '64640960000000000000000',
      feedId: '0x0003',
      samples: 30,
      decimals: 18,
      windowStartTs: 1729999970,
      windowEndTs: 1730000000,
      effectiveWindowStartTs: 1729999971,
      effectiveWindowEndTs: 1729999997,
    })
    .persist()

export const mockTwapIncompleteResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/twap', { feedId: '0x0005', windowSeconds: 30 })
    .reply(200, { feedId: '0x0005' })
    .persist()

export const mockTwapErrorResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/twap', { feedId: '0x0004', windowSeconds: 30 })
    .reply(500, { error: 'Internal Server Error' })
    .persist()

// SPY staging (testnet) data-streams feeds from the reference-data-directory:
// RegularHours -> open, ExtendedHours -> extended, OvernightHours -> overnight.
// No ClosedHours feeds exist on staging, so the overnight feed doubles as closed.
export const SPY_FEEDS = {
  open: '0x000b355642ce85f1a35c19651d86e0f62b9d80469b4b076032250b838aa1a291',
  closed: '0x000bccf7f0cabd7a4c9d1936188c9d3cb879d5e5ef35324125e32d11a2cbd116',
  overnight: '0x000bccf7f0cabd7a4c9d1936188c9d3cb879d5e5ef35324125e32d11a2cbd116',
  extended: '0x000bbb370f42279bdf6ef55c21b05e319d7e9ca316369c44387a8b5cf17bab3c',
}

const TWO_SESSION_FEEDS = {
  open: SPY_FEEDS.open,
  closed: SPY_FEEDS.closed,
}

const KALMAN_PARAMS = {
  closeWindowSeconds: 10,
  openWindowSeconds: 10,
  blendSeconds: 30,
  sigmoidSteepness: 10,
  maxAnchorAgeSeconds: 600,
}

const WINDOW_END_TS = 1757001600

export const mockBlendedNyseResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market: 'nyse', feeds: SPY_FEEDS })
    .reply(200, {
      data: {
        rawStitchedPrice: '64640960000000000000000',
        rawPrice: '64640960000000000000001',
        indicatorPrice: '64640960000000000000000',
        decimals: 18,
        indicatorType: 'twap',
        stitchingType: 'kalman',
        market: 'nyse',
        session: 'open',
      },
      timestamps: {
        evaluatedAtTs: WINDOW_END_TS,
        observationsTimestamp: 1757001595,
        windowStartTs: 1757001540,
        windowEndTs: WINDOW_END_TS,
      },
      metadata: {
        feedsUsed: [SPY_FEEDS.open, SPY_FEEDS.extended],
        stitchingApplied: true,
        anchor: {
          price: '64640950000000000000000',
          ts: 1757001530,
          ageSeconds: 70,
        },
        stitching: { mode: 'kalman', params: KALMAN_PARAMS, phase: 'handoff' },
        indicator: { type: 'twap', windowSeconds: 60, endTs: WINDOW_END_TS },
      },
    })
    .persist()

export const mockBlendedTwoSessionResponse = (market: string): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market, feeds: TWO_SESSION_FEEDS })
    .reply(200, {
      data: {
        rawStitchedPrice: '64640960000000000000000',
        rawPrice: '64640960000000000000001',
        indicatorPrice: '64640960000000000000000',
        decimals: 18,
        indicatorType: 'twap',
        stitchingType: 'kalman',
        market,
        session: 'open',
      },
      timestamps: {
        evaluatedAtTs: WINDOW_END_TS,
        observationsTimestamp: 1757001598,
        windowStartTs: 1757001540,
        windowEndTs: WINDOW_END_TS,
      },
      metadata: {
        feedsUsed: [SPY_FEEDS.open],
        stitchingApplied: false,
        anchor: null,
        stitching: { mode: 'kalman', params: KALMAN_PARAMS, phase: 'raw' },
        indicator: { type: 'twap', windowSeconds: 60, endTs: WINDOW_END_TS },
      },
    })
    .persist()

// The metadata group is debug-only, so a response without it must still succeed
export const mockBlendedWithoutMetadataResponse = (market: string): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market, feeds: TWO_SESSION_FEEDS })
    .reply(200, {
      data: {
        rawStitchedPrice: '64640960000000000000000',
        rawPrice: '64640960000000000000001',
        indicatorPrice: '64640960000000000000000',
        decimals: 18,
        indicatorType: 'twap',
        stitchingType: 'kalman',
        market,
        session: 'open',
      },
      timestamps: {
        evaluatedAtTs: WINDOW_END_TS,
        observationsTimestamp: 1757001598,
        windowStartTs: 1757001540,
        windowEndTs: WINDOW_END_TS,
      },
    })
    .persist()

export const ADAPTIVE_PARAMS = {
  closeWindowSeconds: 10,
  openWindowSeconds: 10,
  blendSeconds: 30,
  sigmoidSteepness: 10,
  maxAnchorAgeSeconds: 600,
  emaHalfLifeSeconds: 57.53,
}

const LAST_SEEN_TIMESTAMP_NS = '1757001594123456789'

const blendedNoIndicatorResponse = (stitching: { mode: string; params: object }) => ({
  data: {
    rawStitchedPrice: '64640960000000000000000',
    rawPrice: '64640960000000000000001',
    indicatorPrice: '64640960000000000000000',
    decimals: 18,
    indicatorType: 'none',
    stitchingType: stitching.mode,
    market: 'nyse',
    session: 1,
    stitchedBid: '64640950000000000000000',
    rawBid: '64640950000000000000001',
    stitchedAsk: '64640970000000000000000',
    rawAsk: '64640970000000000000001',
    stitchedMid: '64640960000000000000000',
    rawMid: '64640960000000000000001',
    referenceBid: '64640940000000000000000',
    referenceAsk: '64640980000000000000000',
    referenceMid: '64640960000000000000002',
  },
  timestamps: {
    evaluatedAtTs: WINDOW_END_TS,
    observationsTimestamp: 1757001595,
    windowStartTs: WINDOW_END_TS,
    windowEndTs: WINDOW_END_TS,
  },
  underlying: {
    bidVolume: '100000000000000000000',
    askVolume: '200000000000000000000',
    lastSeenTimestampNs: LAST_SEEN_TIMESTAMP_NS,
  },
  metadata: {
    feedsUsed: [SPY_FEEDS.open],
    stitchingApplied: false,
    anchor: null,
    stitching: { ...stitching, phase: 'raw' },
    indicator: { type: 'none', windowSeconds: 0, endTs: WINDOW_END_TS },
  },
})

// Slow (oracle price) lending request: adaptive stitching with no indicator
export const mockBlendedAdaptiveResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', {
      market: 'nyse',
      feeds: SPY_FEEDS,
      indicator: { type: 'none' },
      stitching: { mode: 'adaptive', params: ADAPTIVE_PARAMS },
    })
    .reply(200, blendedNoIndicatorResponse({ mode: 'adaptive', params: ADAPTIVE_PARAMS }))
    .persist()

// Fast (IRP) lending request: kalman stitching with no indicator
export const mockBlendedKalmanNoneResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', {
      market: 'nyse',
      feeds: SPY_FEEDS,
      indicator: { type: 'none' },
      stitching: { mode: 'kalman' },
    })
    .reply(200, {
      ...blendedNoIndicatorResponse({ mode: 'kalman', params: KALMAN_PARAMS }),
      // The Data Engine sends lastSeenTimestampNs as a JSON number, which exceeds
      // Number.MAX_SAFE_INTEGER and loses precision on parse
      underlying: {
        bidVolume: '100000000000000000000',
        askVolume: '200000000000000000000',
        // eslint-disable-next-line @typescript-eslint/no-loss-of-precision
        lastSeenTimestampNs: 1757001594123456789,
      },
    })
    .persist()

export const mockBlendedErrorResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market: 'nasdaq', feeds: TWO_SESSION_FEEDS })
    .reply(400, { error: "unknown market 'nasdaq'" })
    .persist()

export const mockBlendedInsufficientDataResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market: 'jpx', feeds: TWO_SESSION_FEEDS })
    .reply(503, { error: 'INDICATOR_INSUFFICIENT_DATA: too few observed seconds in window' })
    .persist()

export const mockBlendedInternalErrorResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market: 'krx', feeds: TWO_SESSION_FEEDS })
    .reply(500, { error: 'FETCH_ERROR' })
    .persist()

export const mockBlendedIncompleteResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/blended', { market: 'metals', feeds: TWO_SESSION_FEEDS })
    .reply(200, { data: { market: 'metals', decimals: 18 } })
    .persist()

export const mockWebSocketServer = (URL: string): MockWebsocketServer => {
  const mockWsServer = new MockWebsocketServer(URL + '/api/v1/ws', { mock: false })
  mockWsServer.on('connection', (socket) => {
    const sendAllReports = () => {
      socket.send(
        JSON.stringify({
          report: {
            feedID: '0x0003',
            fullReport:
              '0x00094baebfda9b87680d8e59aa20a3e565126640ee7caeab3cd965e5568b17ee00000000000000000000000000000000000000000000000000000000011cf889000000000000000000000000000000000000000000000000000000040000000100000000000000000000000000000000000000000000000000000000000000e0000000000000000000000000000000000000000000000000000000000000022000000000000000000000000000000000000000000000000000000000000003000001010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000012000039d9e45394f473ab1f050a1b963e6b05351e52d71e507509ada0c95ed75b80000000000000000000000000000000000000000000000000000000068e8078d0000000000000000000000000000000000000000000000000000000068e8078d000000000000000000000000000000000000000000000000000043558e4712b100000000000000000000000000000000000000000000000000342bbf6c72570000000000000000000000000000000000000000000000000000000000690f948d00000000000000000000000000000000000000000000199cb834cf57ffdf088000000000000000000000000000000000000000000000199c7e7bda4eec36220000000000000000000000000000000000000000000000199cd928848eb967e880000000000000000000000000000000000000000000000000000000000000000639bc9e08ee2b405731a2aaf8e4849c7da16c1c6e150252e93bea9643fc12df39fba87d30ca0b8227e56fa4b28884510f9f3117e7d76b716965d273102b07651cf1541259a267118e0bd48611adfa57fc8a3b1e465ebe0e38ed6337deb764bca42884e0fb01f66ee9cb198fc6f85a63b34f1d65eb460c3b8f6847f11231677d6b8551b69b16b3ba635c1159a39c1b8b4fa4cd19843c2bc7b8663e3c77106127effa776ade295637851f7d0b616ca6f6f43520b5ee7072a1b0fe461e7312a842b600000000000000000000000000000000000000000000000000000000000000066536f0144f5cae7416977c93e57d1e46bb089bf28f20b9e2ba41fc0f4cfa3d7e19ff930fd47e7a94007dd89da63f8f5bc7dd8261dcbe4722e5fb17cd46d8b53d51ed3a56d7527712ecc6bbae15c4d9a7d20e0bce87c8211459d77034c1a75e350e4ecb20e17ae4fe4dbe0490a2d4df638ba621a3f2785ebdff4c7e3846e346d536a24e1da16b83d51e79b05611e539a2a136317af356418a00641c40610b33b84bd533eb46f9186b1d6283db8e924a43cfaa4a4e82407c96102d0707f098741a',
          },
        }),
      )
      socket.send(
        JSON.stringify({
          report: {
            feedID: '0x0007',
            fullReport:
              '0x00094baebfda9b87680d8e59aa20a3e565126640ee7caeab3cd965e5568b17ee00000000000000000000000000000000000000000000000000000000011cf900000000000000000000000000000000000000000000000000000000040000000100000000000000000000000000000000000000000000000000000000000000e000000000000000000000000000000000000000000000000000000000000001e000000000000000000000000000000000000000000000000000000000000002c0000101000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000e000070f4b71834a1b005b6c0f0ef3e3a2928aceaa51a1099f834e340e37ab498d0000000000000000000000000000000000000000000000000000000068e778000000000000000000000000000000000000000000000000000000000068e7780000000000000000000000000000000000000000000000000000005af3107a400000000000000000000000000000000000000000000000000000038d7ea4c680000000000000000000000000000000000000000000000000000000000068ea1b00000000000000000000000000000000000000000000000000100dbd77711450000000000000000000000000000000000000000000000000000000000000000006aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaabbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff0000000000000000000000000000000000000000000000000000000000000006aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaabbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
          },
        }),
      )
      socket.send(
        JSON.stringify({
          report: {
            feedID: '0x0008',
            fullReport:
              '0x00094baebfda9b87680d8e59aa20a3e565126640ee7caeab3cd965e5568b17ee00000000000000000000000000000000000000000000000000000000011cf8cd000000000000000000000000000000000000000000000000000000040000000100000000000000000000000000000000000000000000000000000000000000e000000000000000000000000000000000000000000000000000000000000002200000000000000000000000000000000000000000000000000000000000000300000000010001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001200008707410e2c111fb0e80cab2fa004b215eea2d95b106e700243f9ebcc8fbd90000000000000000000000000000000000000000000000000000000068e807bb0000000000000000000000000000000000000000000000000000000068e807bb000000000000000000000000000000000000000000000000000043491896d897000000000000000000000000000000000000000000000000003428a469177f8700000000000000000000000000000000000000000000000000000000690f94bb000000000000000000000000000000000000000000000000186ce8239a1b48800000000000000000000000000000000000000000000000210ab84726b037800000000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000006cb0e76f0859dbe0b25b771a7ba589daf44a1bd948041954edacd4f68f2d81f82a5a5026d2a495d52997e9ad83255a156b7b1d3878706b08e96e3854ec09ba8c28e21f2d82b8d8067e5601033744600cc557201b31f69a8fe197d995f611599969e157994d8a9cac829a7e1fd37e30ed169bb42d91af3718bcbfc0d675c027557a2ecb34978a5baee4b3b122e3a8d6feebfbee8af59f7ddf3049927079d0d217804a1dfcd89b6bfae14923fdf36a2edd6c1205d45f9688ec5edccd0ea47c1c6e500000000000000000000000000000000000000000000000000000000000000062637cd4de8557cb0f40fd0f22db6ec5b1bb82d55ab8bcfe4e663df5c6a7f2806475cac29d1050f1142334f358a6b7f444091a3f8af24b10c6c15ef2e71c83ae857ca5b99cbe9af336da21ca7cbfef1da76ed141090783ec5ea2b06d397e2aa8f1d8653b634e9f2e820131034cc6bb84eb63922eea1aea60945f535a0fa850ba238c3ad195a209405d9c84fd73b7de63e16510efffc63e356e046e6ff658692974e1201be86ae3a06492d1af321d1d9a6d77742e2f607351ff14681b0aae2da58',
          },
        }),
      )
      socket.send(
        JSON.stringify({
          report: {
            feedID: '0x000b5',
            fullReport:
              '0x00094baebfda9b87680d8e59aa20a3e565126640ee7caeab3cd965e5568b17ee00000000000000000000000000000000000000000000000000000000016e6cb6000000000000000000000000000000000000000000000000000000040000000100000000000000000000000000000000000000000000000000000000000000e000000000000000000000000000000000000000000000000000000000000002c000000000000000000000000000000000000000000000000000000000000003a0010001010100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001c0000b5b1b8e542a6df9ba9dde5d1414d7ae63d62e57beb7f1467b8466780c336c000000000000000000000000000000000000000000000000000000006920dc1d000000000000000000000000000000000000000000000000000000006920dc1d0000000000000000000000000000000000000000000000000000692fbba7ee00000000000000000000000000000000000000000000000000005d6f4c28e02a0f000000000000000000000000000000000000000000000000000000006948691d00000000000000000000000000000000000000000000000c370335ad4ee480000000000000000000000000000000000000000000000000001878c78a248a320000000000000000000000000000000000000000000000000c36aa644f3782000000000000000000000000000000000000000000000000000821ab0d441498000000000000000000000000000000000000000000000000000c375c070b6647000000000000000000000000000000000000000000000000000821ab0d441498000000000000000000000000000000000000000000000000000c077b2a52cb2e00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000678973865fd99c2db5792344b322b02fe756bf17fa9ff08956b0a11cc90cd220eb3d269d0fc7d00045ad61485770d97d6c792d34aa629d28ea3842d4a9eeb21d1cce4352e78d040458197361ec07f5c63570a52ac673b4f2e99b51dea48e5fdea662f30f90f154e0617712804d25ceb0b0bb89ad47e6d6530b797b2a52c6a4b77ae07ba227eed09c41426ba59606270efd8219fa1b09b40ffdd8a05dfa1dd755181cc6c0756e8160e3632876be343f048ab433167d64453235c4f95fad15d298c00000000000000000000000000000000000000000000000000000000000000064a8a69af25288efad814ddd0cb43eaef65ec54cbd02988034394d0c23f5d28d83e03741fb8f486723ab7443703f4e9b462b1011297fa345d4141827c52e68cd369a6808038ce21cc80da2b612c552110cadc0805e303b5a8247ba961476cec840ac48b4c47b052b550fc58ce6af88920b35dfaf6c5a0b58b9258490f601c84c46ccfc77960b1d3902747bc8b4817008e64376090ab2139a853fe7d07726f7f3814b275de57f7cdee746649355ac8b2db1d07acee309be9d1745916b815407d18',
          },
        }),
      )
    }

    // Send reports on a repeating interval so that subscription variants
    // registered after the initial connection (e.g. with resultPath/decimals)
    // receive cache entries.
    const interval = setInterval(sendAllReports, 100)
    socket.on('close', () => clearInterval(interval))
  })

  return mockWsServer
}

export const COMPUTE_FEED_ID = '0x000362205e10b3a147d02792eccee483dca6c7b44ecce7012cb8c6e0b68b3ae9'

const computeSuccessBody = (trimPct: number, windowEndTs: number) => ({
  result: '64640960000000000000000',
  feedId: COMPUTE_FEED_ID,
  method: 'trimmed_mean',
  params: { trimPct },
  decimals: 18,
  windowStartTs: windowEndTs - 60,
  windowEndTs,
  metadata: { samples: 57, samplesUsed: 36, gHead: 1, gInt: 2, gTail: 0 },
})

export const mockComputeResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/compute', { feedId: COMPUTE_FEED_ID, method: 'trimmed_mean', windowSeconds: 60 })
    .reply(200, computeSuccessBody(20, 978347470))
    .persist()

export const mockComputeResponseWithParamsAndEndTs = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/compute', {
      feedId: COMPUTE_FEED_ID,
      method: 'trimmed_mean',
      windowSeconds: 60,
      params: { trimPct: 10 },
      endTs: 1730000060,
    })
    .reply(200, computeSuccessBody(10, 1730000060))
    .persist()

export const mockComputeInsufficientDataResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/compute', { feedId: '0x0006', method: 'trimmed_mean', windowSeconds: 60 })
    .reply(
      503,
      { error: 'insufficient report data to compute a reliable result for this window' },
      { 'Cache-Control': 'no-cache' },
    )
    .persist()

export const mockComputeInvalidSettingsResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/compute', {
      feedId: COMPUTE_FEED_ID,
      method: 'trimmed_mean',
      windowSeconds: 60,
      params: { trimPct: 50 },
    })
    .reply(400, { error: 'compute: invalid settings: trimPct must be between 0 and 49, got 50' })
    .persist()

export const mockComputeErrorResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/compute', { feedId: '0x0004', method: 'trimmed_mean', windowSeconds: 60 })
    .reply(500, { error: 'failed to compute' })
    .persist()

export const mockComputeIncompleteResponse = (): nock.Scope =>
  nock('https://api.dataengine.chain.link')
    .post('/api/v1/compute', { feedId: '0x0005', method: 'trimmed_mean', windowSeconds: 60 })
    .reply(200, { feedId: '0x0005', method: 'trimmed_mean' })
    .persist()
