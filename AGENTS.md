# Project guidance

- Read the relevant design documents in `docs/` before modifying a subsystem.
- Keep the engine independent of UI, DOM, Canvas and browser globals. Studio consumes the public SDK; do not duplicate composition algorithms in UI code.
- Do not substitute unconstrained independent random jitter for composition. Preserve reproducibility and prefer simple, explainable algorithms.
- When changing an algorithm, add relevant tests and update or add fixed visual samples.
- Verify licenses for every font and glyph resource before use. Keep art resource licenses separate from the MIT code license.
- Never commit secrets, personal information, or unauthorized assets. Limit dependencies and monitor bundle size.
- Run local checks successfully before committing: `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`.
- Keep each PR focused on one development batch. Update design docs with significant architecture changes.
