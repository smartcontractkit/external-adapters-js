---
'@chainlink/blocksize-capital-adapter': patch
'@chainlink/cfbenchmarks-adapter': patch
'@chainlink/coinmetrics-adapter': patch
'@chainlink/coinmetrics-lwba-adapter': patch
'@chainlink/ncfx-adapter': patch
'@chainlink/tiingo-adapter': patch
---

Bump @chainlink/external-adapter-framework to 2.20.1. On LWBA endpoints the framework now checks the bid, mid and ask invariant when a value is written to the cache: a value that fails it returns a 502 instead of a 500, and does not replace a cached valid value
