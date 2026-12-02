# Design

## Purpose

Calligraphy Engine is a generative Chinese calligraphy composition SDK: it turns ordinary text into editable spatial structure. It is not conventional typesetting or a brush-painting program. “Make text flow like calligraphy” means coherent axes, rhythm and spatial relationships, not unrelated random transforms. Studio is an independent local web workbench for creation, algorithm inspection and visual validation.

## Principles and boundaries

- TypeScript strict, small npm workspaces, reproducible seeded algorithms; explainable stages before complex optimization.
- The SDK is framework-agnostic, runs in Node and browsers, and its core has no DOM, Canvas or browser globals. The SDK renderers and Studio can use caller-selected system fonts; no remote model, backend, InkPoem code, or bundled font is required.
- Document, glyph resources, composition, rendering and editing have separate responsibilities. The renderer consumes placements; it must not calculate a new composition. Future browser-specific I/O, font measurement and Canvas operations belong in adapters, not the core.
- M1-A adds a provider contract, explicit missing-glyph resolution, a pure SVG serializer and a Canvas adapter. Studio uses the public SVG renderer and owns controls and debug overlay; export removes the overlay. No concrete font provider, ink analysis, optimizer or editable locks are implemented.

## Dependency direction and flow

`text + canvas + settings + seed → segment → plan columns → correlated flow / rhythm → logical-bound checks → document → renderer / editor`

The document is the common interchange object. Composition will depend on document types and abstract glyph metadata, never the other way around. The M1-A `GlyphProvider` describes font-backed variants with resource and license metadata; a later Glyph Engine will add ink bounds, area, centroid and occupancy masks. Applications remain responsible for checking provenance and licenses. A future Composition Engine separates global planning, continuous flow, rhythmic sizing/spacing, spatial harmony, collision checks and multi-objective optimization. SVG and Canvas renderers consume the same stored placements and optional resolution; the Canvas adapter receives a caller-owned context. PNG and portable asset loading are future work. Editing commands will change document placements or request a constrained local/global recomposition, with undo/redo owned by an editing layer. Nothing in Studio is required by the SDK.

Third-party applications, including future Chinese Seal and InkPoem integrations, call versioned public SDK interfaces and supply their own assets and adapters. No dependency on third-party application source or runtime is permitted.

## Planned shared foundation and composition strategies (M3+)

The existing vertical calligraphy path stays intact. M3 will introduce resource-neutral ink analysis and spatial predicates, then a **separate seal composition strategy**. This is a design direction, not a statement that these APIs already exist.

```text
Studio / InkPoem / Chinese Seal
              |
         public SDK API
              |
   +----------+----------+
   |                     |
calligraphy strategy   seal strategy
(column flow, rhythm)  (whole impression, density)
   |                     |
   +----------+----------+
              |
   shared glyph identity, ink geometry,
   transforms, constraints, scoring, editing
              |
    caller-supplied resource providers
```

Both strategies will consume verified, unit-documented ink geometry instead of treating a logical em square as a glyph outline. Keep resource identity, analysis precision, missing/unknown states and transform semantics consistent. An outline sampler or raster mask is an approximation unless its exactness is established. Generic boundary/collision predicates must not depend on seal UI configuration. Separate immutable placements from strategy-specific planning inputs; validate any new document schema explicitly and keep schema 1/2 replay unchanged.

The seal strategy must support short whole-impression composition, explicit reading order, non-rectangular inset boundaries, stable density and bounded anisotropy. It should not run the calligraphy continuous-column algorithm with a tiny canvas. A future `composeSeal` API and seal result/schema are proposals; no such API is exported in M2-C. The application remains responsible for its fonts, historical glyph choices, positive/negative carving, visual treatments, final export presentation and other product features. Common editing commands and geometry are reusable, but each strategy enforces its own constraints.

Early cross-domain fixtures will inform M3-A; seal composition is planned for M3-D after M3-B/C. Do not require Chinese Seal or InkPoem checkout, runtime, private resources or network access for the SDK. Borrow technical ideas from downstream implementations only within explicit code-release and asset-license boundaries. Distribute an independently testable, versioned package before production integration. See the [roadmap](ROADMAP.md) for scope, compatibility, CI and opt-in rollout gates.

## M0 choices

Each newline starts a column, including empty columns. There is no automatic wrapping. Grapheme segmentation preserves extended Han, variation selectors and combining sequences; offsets locate substrings in the unchanged source. Logical em squares and fixed per-column lanes are deliberately conservative. Horizontal and vertical clearance and rotated bounds are checked, but this does not measure ink or guarantee rendered font contours fit the square. Seeded smooth waves correlate nearby glyphs; styles are intentionally simple and not a claim to artistic quality. A failure raises `ComposeError` with `INVALID_INPUT` or `INSUFFICIENT_SPACE` instead of silently clipping. See [document format](DOCUMENT-FORMAT.md) for units and [algorithms](ALGORITHMS.md) for details.

## Non-goals

M0 excludes brush strokes, font outline parsing, ink collision, aesthetic optimization, font distribution, variant selection, editing/locks, save/load UI, and cross-device pixel-identical rendering. Logical geometry is not ink geometry. System font fallback varies by OS and installed fonts.

## Initial performance budgets (targets, not measured guarantees)

- Core SDK ≤50 KiB gzip, excluding fonts and optional parsers. `npm run build` reports the gzip size of all unminified engine ESM modules concatenated in sorted path order using Node's zlib; this is a repeatable size proxy, not a browser bundle guarantee.
- After assets are ready, ≤200 ms for a typical ≤100-character composition on desktop; editing target 60 FPS; future ordinary local optimization ≤100 ms.
- No large Chinese font or unnecessary asset on first load; no required server runtime. M0 does not yet benchmark these timing targets.

## Longer-term SDK and Studio direction

The proposed public API may grow to include `createEngine`, `composeVariants`, `composeSeal`, `reflow`, `updateGlyph`, `evaluate`, `validate`, `serialize` and `deserialize`. The implemented M1-B exports are `validateDocument`, `serializeDocument` and `deserializeDocument`; the other names remain design candidates; `renderSVG` and `renderCanvas` are implemented in M1-A but their early APIs are not yet frozen. Keep module boundaries purposeful: split core, document, geometry, glyph, composition, styles, rendering and adapters as they become necessary, rather than scaffolding empty directories. Use npm ESM with declarations, Vitest, and later browser interaction tests (for example, Playwright).

Studio should keep the artwork central: warm-white or light paper, deep ink, restrained controls and responsive desktop/mobile presentation. M2-A provides rectangular hanging-scroll, square, handscroll and couplet presets with explicit blank inscription and seal regions; curved fan geometry remains planned. Candidate compositions, per-glyph transforms, variant replacement, locks, local reflow, undo/redo and JSON/SVG/PNG export should be introduced in the roadmap batches. Static hosting is an option; there is no required backend. Do not duplicate InkPoem's poetry library, background templates or sharing system. Keep the layout and brush/ink representation separate.

See [the original M0 implementation brief](M0.md) and the [roadmap](ROADMAP.md) for scope and acceptance criteria.

## M1-A rendering decisions

`renderSVG(document, options)` emits SVG as a string without DOM globals. `renderCanvas(document, context, options)` is a small structural adapter: it does not create a canvas, access browser globals, clear or resize the target, or set device pixel ratio. Callers prepare the context and font availability. Both use the document's existing center, rotation, scale and reading order; neither runs layout. They validate finite geometry and resolution alignment, but are not complete document validators. Canvas uses `middle` baseline and SVG uses `central`; browser/font metrics can differ, so geometric transform equivalence does not imply pixel-identical output. Fonts are external, coverage is unknown in the system-font path, and missing provider glyphs require an explicit error or fallback.

## M1-B document boundary

The SDK validates unknown schema 1 and 2 data into a detached snapshot before serialization or after parsing. It preserves existing placements and does not invoke composition, load resources, or use Studio. Unsupported versions and unknown fields are errors, not inferred migrations. Schema 1 has no predecessor; migration from 1 to 2 is explicit and covered by an archived fixture. See [document format](DOCUMENT-FORMAT.md) for validation scope and limitations.

## M2-A planning boundary

`composeArtwork(options)` returns `{ document, plan }`: the plan contains the chosen format, canvas, four margins, safe rectangle, content rectangle, ordered column lanes and explicit reservations; the document contains the resulting placements. The planner never draws inscription or seal content. Studio consumes this API and displays plan geometry only as removable debug guides. `compose` remains available for the original uniform-margin layout. Preset dimensions are logical units: hanging scroll 800×1200, square 1000×1000, handscroll 1400×800, couplet 1000×1200; each can use an explicit canvas override, and custom requires one. Default margins are 80 per side.

Schemas 1 and 2 cannot store plan metadata: a saved document preserves the placements but not the format, non-uniform margins or reservation rectangles. `settings.margin` is the minimum of the four planning margins, not a complete reconstruction recipe. An application that needs to re-plan must separately retain the planning options or plan until a future versioned document schema defines those fields and migrations. No fan silhouette, non-rectangular packing, inscription text, seal image, or actual ink geometry is implemented in this batch.

## M2-B flow boundary

The SDK evaluates a seeded continuous column axis in canvas coordinates and uses its tangent for rotation. A shared smooth signal couples size and spacing; its strength is controlled by the existing style settings. Lane width bounds drift and rotated logical squares determine clearance. Studio uses the same public composition API and exposes the rhythm control in both flowing and rhythmic styles. See [algorithms](ALGORITHMS.md) for the signal, limits and numerical placement. The implementation does not inspect actual glyph ink, semantics, or artistic quality. M2-B documents identify their engine as `0.0.0-m2b` and preserve their stored placements.

## M2-C style boundary

Six immutable profiles parameterize the flow algorithm and can be overridden through the SDK. Studio consumes the public profiles to present the presets and applicable controls. Schema 2 records the resolved profile; the explicit schema 1 migration records `null` because historical profiles were not persisted, and never recomposes glyphs. Both versions remain readable. Neither schema contains the complete artwork plan or measures ink. See [algorithms](ALGORITHMS.md#m2-c-style-system) and [document format](DOCUMENT-FORMAT.md).
