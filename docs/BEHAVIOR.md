# Hover display behavior

Fictional software and defect. Not MDE or MAGTAB software, not derived from any fielded system, no real defect reported. Thresholds are notional.

The store validates the unchanged shared message contract, then applies ordering
per channel. A duplicate or lower sequence, or a regressing source timestamp,
returns false without replacing accepted data. A higher sequence with an equal
timestamp is accepted.

Ingestion reads `channel`, `seq`, `sampledAt`, and `value` once each into a plain
snapshot, then validates, order-checks, and stores only that snapshot. The contract
accepts these fields when they are inherited from a prototype or backed by getters,
so a single read is what keeps the validated, compared, and stored data identical.
Caller objects are never read again afterwards and never changed. The snapshot holds
exactly the four contract fields named in HD-REQ-107; other properties of a caller's
object are not retained.

Every `render(channel)` call reads the injected clock once, before reading the
sample and its expiry record. An injected clock may deliver packets and render
again before it returns, so each frame describes the state its own clock reading
left behind. The viewer then computes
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
Once a channel renders STALE, the viewer records that sample's source time. If the
clock later moves backward, any sample at or before that source time stays STALE
(or INVALID if its age becomes negative) and reports its true source age; it never
returns to CURRENT. Only an accepted sample with a newer source time that is fresh
at render time restores CURRENT. That record only moves forward, so a nested or
concurrent frame cannot withdraw an expiry another frame already reported.
A future-dated sample remains INVALID until the clock reaches its source time,
as required by the prewritten verification.

For HD-REQ-116, `reconnect()` delegates to the existing injected transport callback
and returns its result. Neither a request nor transport restoration changes the
accepted sample or its age. Old and duplicate packets cannot restore CURRENT;
recovery from stale data requires an accepted sample that is fresh at render time.
The absence of a disconnect event does not establish freshness or prove link loss.

`npm test` covers the existing tests, 60 regression tests, and all five
engineer-owned verification tests with their pending options removed.
`npm run verify:requirements` separately enforces the same unchanged verification
assertions. The shared contract, public viewer API, and per-render clock remain
unchanged. No scheduler or browser UI is part of this repository; the external
simulator must continue calling render on every animation frame, even in silence.
