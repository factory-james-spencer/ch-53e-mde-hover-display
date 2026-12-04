# Hover display behavior

Fictional software and defect. Not MDE or MAGTAB software, not derived from any fielded system, no real defect reported. Thresholds are notional.

The store copies contract-valid messages and keeps independent samples per channel.
It rejects duplicate or lower sequence numbers and regressing source timestamps,
returning false without replacing the accepted sample. A higher sequence with the
same source timestamp is allowed, but does not refresh the source age.

On every render, including continuous renders during silence, the viewer uses its
injected clock to compute `ageMs = now - sampledAt` (HD-REQ-114–115). The simulation
assumes a shared epoch for the clock and source timestamps.

| Condition | Status | Value | Age | Reconnect |
|---|---|---|---|---|
| No accepted sample | NO DATA | null | null | Enabled |
| Source time is in the future | INVALID | Retained, non-current | Negative | Enabled |
| Age is 0 through less than 1000 ms | CURRENT | Accepted value | Source age in ms | Disabled |
| Age is at least 1000 ms | STALE | Retained, non-current | Source age in ms | Enabled |

Thus a sample is CURRENT at 999 ms and STALE at exactly 1000 ms, without another
packet. Rejected packets never reset age. Future-dated samples remain INVALID
until the clock reaches their source time, when the same age rules apply.
Each channel ages independently; a fresh accepted sample restores CURRENT.

Reconnect calls the injected transport callback and returns its result
(HD-REQ-116). It never clears the sample, changes its timestamp, or validates old
data, even when transport reconnect succeeds. Stale data needs a fresh accepted
sample to recover. The viewer API, message contract, and continuous rendering
remain unchanged.

STALE describes source age, not transport health. Silence can reflect interrupted
transport, a stalled source, or rejected packets. No DISCONNECTED or LINK LOST
state is inferred without transport evidence.
