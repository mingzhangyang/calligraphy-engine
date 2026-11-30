# Design

## Purpose

Calligraphy Engine is a generative Chinese calligraphy composition SDK: it turns ordinary text into editable spatial structure. It is not conventional typesetting or a brush-painting program. “Make text flow like calligraphy” means coherent axes, rhythm and spatial relationships, not unrelated random transforms. Studio is an independent local web workbench for creation, algorithm inspection and visual validation.

## Principles and boundaries

- TypeScript strict, small npm workspaces, reproducible seeded algorithms; explainable stages before complex optimization.
- The SDK is framework-agnostic, runs in Node and browsers, and its core has no DOM, Canvas or browser globals. System fonts are used only by the Studio SVG adapter; no remote model, backend, InkPoem code, or bundled font is required.
- Document, glyph resources, composition, rendering and editing have separate responsibilities. The renderer consumes placements; it must not calculate a new composition. Future browser-specific I/O, font measurement and Canvas operations belong in adapters, not the core.
- M0 has a pure `compose` API and logical bounds helper. It has no actual glyph provider, ink analysis, optimizer, editable locks, or engine-level rendering API. Studio owns the prototype SVG renderer, controls and debug overlay. Export removes the overlay.

## Dependency direction and flow

`text + canvas + settings + seed → segment → plan columns → correlated flow / rhythm → logical-bound checks → document → renderer / editor`

The document is the common interchange object. Composition will depend on document types and abstract glyph metadata, never the other way around. A future Glyph Engine will obtain versioned variants, ink bounds, area, centroid and occupancy masks via `GlyphProvider`. It will own provenance and licenses. A future Composition Engine separates global planning, continuous flow, rhythmic sizing/spacing, spatial harmony, collision checks and multi-objective optimization. Renderers (SVG, Canvas, PNG) consume the same document and resource references; browser adapters bridge platform APIs. Editing commands will change document placements or request a constrained local/global recomposition, with undo/redo owned by an editing layer. Nothing in Studio is required by the SDK.

Third-party applications, including a future InkPoem integration, call versioned public SDK interfaces and supply their own assets and adapters. No dependency on third-party application source or runtime is permitted.

## M0 choices

Each newline starts a column, including empty columns. There is no automatic wrapping. Grapheme segmentation preserves extended Han, variation selectors and combining sequences; offsets locate substrings in the unchanged source. Logical em squares and fixed per-column lanes are deliberately conservative. Horizontal and vertical clearance and rotated bounds are checked, but this does not measure ink or guarantee rendered font contours fit the square. Seeded smooth waves correlate nearby glyphs; styles are intentionally simple and not a claim to artistic quality. A failure raises `ComposeError` with `INVALID_INPUT` or `INSUFFICIENT_SPACE` instead of silently clipping. See [document format](DOCUMENT-FORMAT.md) for units and [algorithms](ALGORITHMS.md) for details.

## Non-goals

M0 excludes brush strokes, font outline parsing, ink collision, aesthetic optimization, font distribution, variant selection, editing/locks, save/load UI, and cross-device pixel-identical rendering. Logical geometry is not ink geometry. System font fallback varies by OS and installed fonts.

## Initial performance budgets (targets, not measured guarantees)

- Core SDK ≤50 KiB gzip, excluding fonts and optional parsers. `npm run build` reports unminified engine ESM gzip reproducibly with Node's zlib; this is a conservative single-entry size indicator, not a browser bundle guarantee.
- After assets are ready, ≤200 ms for a typical ≤100-character composition on desktop; editing target 60 FPS; future ordinary local optimization ≤100 ms.
- No large Chinese font or unnecessary asset on first load; no required server runtime. M0 does not yet benchmark these timing targets.

## Longer-term SDK and Studio direction

The proposed public API may grow to include `createEngine`, `composeVariants`, `reflow`, `updateGlyph`, `evaluate`, `validate`, `serialize`, `deserialize`, `renderSVG` and `renderCanvas`. These are design candidates, not implemented M0 exports or frozen signatures. Keep module boundaries purposeful: split core, document, geometry, glyph, composition, styles, rendering and adapters as they become necessary, rather than scaffolding empty directories. Use npm ESM with declarations, Vitest, and later browser interaction tests (for example, Playwright).

Studio should keep the artwork central: warm-white or light paper, deep ink, restrained controls and responsive desktop/mobile presentation. Planned formats include hanging scrolls, square compositions, handscrolls, couplets and fans; plan main text, inscriptions and seal regions explicitly. Candidate compositions, per-glyph transforms, variant replacement, locks, local reflow, undo/redo and JSON/SVG/PNG export should be introduced in the roadmap batches. Static hosting is an option; there is no required backend. Do not duplicate InkPoem's poetry library, background templates or sharing system. Keep the layout and brush/ink representation separate.

See [the original M0 implementation brief](M0.md) and the [roadmap](ROADMAP.md) for scope and acceptance criteria.
