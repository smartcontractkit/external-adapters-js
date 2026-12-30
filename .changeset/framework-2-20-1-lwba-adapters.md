---
'@chainlink/blocksize-capital-adapter': patch
'@chainlink/cfbenchmarks-adapter': patch
'@chainlink/coinmetrics-adapter': patch
'@chainlink/coinmetrics-lwba-adapter': patch
'@chainlink/ncfx-adapter': patch
'@chainlink/tiingo-adapter': patch
---

Bump @chainlink/external-adapter-framework to 2.20.1. On LWBA endpoints the framework now checks the bid, mid and ask invariant when a value is written to the cache: for a value that fails it, the response is a 502 with an error message when no valid value is cached (it was a 500), and a 200 with the cached valid value when one is cached (it was a 500)
