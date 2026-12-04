# Hover display SRS, Revision C

Fictional software and defect. Not MDE or MAGTAB software, not derived from any fielded system, no real defect reported. Thresholds are notional.

This is a fictional hazard-review input, not a real Navy specification or certification artifact.
`sampledAt` and the viewer clock share an epoch in this simulation. Freshness uses source sample time, not receipt time.
The simulator calls render on every animation frame, even when no messages arrive.
`radalt_ft` is a synthetic scalar; the animation uses height over a modeled flat deck. It does not model real radar-altimeter geometry, deck sensing, ship motion compensation, or hover guidance.

| ID | Requirement |
|---|---|
| HD-REQ-101 | With no accepted sample, display NO DATA and null value. |
| HD-REQ-102 | Accept finite numeric values on the three defined channels. |
| HD-REQ-103 | Reject messages violating the shared message contract. |
| HD-REQ-104 | Return independent state for each channel. |
| HD-REQ-105 | Keep the caller's message immutable. |
| HD-REQ-106 | Use the injected clock when rendering. |
| HD-REQ-107 | Preserve channel, seq, sampledAt, value message fields. |
| HD-REQ-108 | Show a valid fresh sample as CURRENT. |
| HD-REQ-109 | Simulate silent interruption without a disconnect callback. |
| HD-REQ-114 | On every render, mark a sample STALE at age >= 1000 ms, without requiring another packet. A negative age is INVALID, never CURRENT. Duplicate/lower sequences and regressing timestamps must not replace the accepted sample. A newly accepted, fresh sample restores CURRENT. Preserve the last value only as explicitly non-current. |
| HD-REQ-115 | Report source-sample age in ms on every render; NO DATA has null age. Never reset age on receipt, duplicates, or reconnect. |
| HD-REQ-116 | Enable reconnect for NO DATA, STALE, or INVALID. Request transport reconnect through the injected callback without changing sample age or making old data CURRENT. Recovery requires a fresh accepted sample. |

Revision C added 114–116 after the fictional hazard review. T&E owns their prewritten verification.
These related gaps should be grouped in one actionable issue with a coverage matrix, not three duplicate fixes.
