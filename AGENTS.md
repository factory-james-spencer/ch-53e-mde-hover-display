# Assignment boundaries

- Fictional software only. Preserve the disclaimer in issue and PR descriptions.
- Preserve `src/contract.js` and the public viewer API. No new dependencies.
- `verification/` is engineer-owned: only remove `{ todo: 'pending implementation' }` options. Never edit assertions.
- Put new regression tests in `tests/`. Update `docs/BEHAVIOR.md`; do not weaken the SRS.
- Run `npm test` and `npm run verify:requirements`. Report real pass/fail/pending counts.
- Do not approve, merge, or deploy. A green Droid review is not human approval.
- Use the already configured Git identity. If it is not the expected noreply identity, stop, do not override it.
