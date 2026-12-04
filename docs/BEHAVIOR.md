# Hover display behavior

Fictional software and defect. Not MDE or MAGTAB software, not derived from any fielded system, no real defect reported. Thresholds are notional.

The store validates the unchanged shared message contract, then applies ordering
per channel. A duplicate or lower sequence, or a regressing source timestamp,
returns false without replacing accepted data. A higher sequence with an equal
timestamp is accepted. Accepted packets are copied; caller objects are not changed.

On every `render(channel)` call, the viewer reads the injected clock and computes
`ageMs = now - sampledAt` using the simulation's shared epoch:

| Condition | Status | Value | Age | Reconnect |
|---|---|---|---|---|
| No accepted sample | NO DATA | null | null | Enabled |
| Age < 0 ms | INVALID | Retained, non-current | Negative source age | Enabled |
| 0 <= age < 1000 ms | CURRENT | Accepted value | Source age | Disabled |
| Age >= 1000 ms | STALE | Retained, non-current | Source age | Enabled |

HD-REQ-114 and HD-REQ-115 do not depend on receiving another packet. Repeated
renders during silence advance age and expire data at exactly 1000 ms.
A delayed higher-sequence packet can be accepted but still be STALE.
A future-dated sample remains INVALID until the clock reaches its source time,
as required by the prewritten verification.

For HD-REQ-116, `reconnect()` delegates to the existing injected transport callback
and returns its result. Neither a request nor transport restoration changes the
accepted sample or its age. Old and duplicate packets cannot restore CURRENT;
recovery from stale data requires an accepted sample that is fresh at render time.
The absence of a disconnect event does not establish freshness or prove link loss.

`npm test` covers the existing tests, 23 new regression tests, and all five
engineer-owned verification tests with their pending options removed.
`npm run verify:requirements` separately enforces the same unchanged verification
assertions. The shared contract, public viewer API, and per-render clock remain
unchanged. No scheduler or browser UI is part of this repository; the external
simulator must continue calling render on every animation frame, even in silence.
