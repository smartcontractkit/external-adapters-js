---
'@chainlink/dxfeed-adapter': patch
---

Skip the O/O exchange code check for `:OCEAD` symbols on `stock_quotes` with `isOvernight`, since OCEAD (Blue Ocean only) quotes carry no exchange code
