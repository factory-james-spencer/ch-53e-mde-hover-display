# CH-53E-inspired hover display

Fictional software and defect. Not MDE or MAGTAB software, not derived from any fielded system, no real defect reported. Thresholds are notional.

This tiny synthetic application supports a Factory engineering demo, not flight operations.
The [NAVAIR story](https://www.navair.navy.mil/news/Super-Stallion-Mission-Data-Team-breaks-new-ground-aviation/Tue-02062024-1232) inspired the context only. Factory did not participate in the reported work.

Node 20+, no dependencies. `npm test` includes explicitly pending engineer-owned tests.
**Pending does not mean passing:** run `npm run verify:requirements` to enforce all verification assertions without pending flags.
The baseline intentionally fails that gate. The PR should pass both commands with no pending tests.

See `docs/SRS.md` and `docs/BEHAVIOR.md`. This is a reliability/requirements defect, not a demonstrated cyber exploit.
