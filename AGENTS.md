# Project guidance

- Read the relevant design documents in `docs/` before modifying a subsystem.
- Keep the engine independent of UI, DOM, Canvas and browser globals. Studio consumes the public SDK; do not duplicate composition algorithms in UI code.
- Do not substitute unconstrained independent random jitter for composition. Preserve reproducibility and prefer simple, explainable algorithms.
- When changing an algorithm, add relevant tests and update or add fixed visual samples.
- Verify licenses for every font and glyph resource before use. Keep art resource licenses separate from the MIT code license.
- Never commit secrets, personal information, or unauthorized assets. Limit dependencies and monitor bundle size.
- Before committing, review the diff for correctness, scope, and unintended changes; run focused local regression checks when practical. Fix known failures before pushing. Local dependency installation and the full validation suite are not prerequisites for committing or pushing.
- Delegate full validation to GitHub CI: `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test` (Vitest), and `npm run build`. Keep automatic CI enabled; do not use `[skip ci]`.
- If local checks cannot run because of missing dependencies, network access, or other environment limitations, document which checks were not run and why in the PR. Do not claim unrun checks passed.
- Before merging, confirm that the full GitHub CI suite passes on the latest PR head; address failures before merge.
- Keep each PR focused on one development batch. Update design docs with significant architecture changes.
