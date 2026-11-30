# PenGPT research notes — from glyph composition to stroke generation

Date: 2026-11-30. Status: exploratory research, not an implementation commitment.

## Sources and scope

- [PenGPT repository](https://github.com/greydanus/pengpt)
- [Author's technical article](https://greydanus.github.io/2026/11/12/pengpt/)
- [Paper](https://greydanus.github.io/assets/pengpt/pengpt.pdf)
- [Browser demo](https://greydanus.github.io/pengpt/)
- [Ink Ritual](https://github.com/iiArius/ink-ritual) / [demo](https://iiarius.github.io/ink-ritual/)
- [CalliMaster](https://arxiv.org/abs/2603.12482)

This note consolidates the preceding research discussion. Source code, weights, licenses, reported metrics and runtime behavior have not been independently audited for this commit. Treat quantitative claims as reported rather than benchmarked. Proposed interfaces and roadmap items below are our own design hypotheses, not PenGPT features.

## Findings

PenGPT (Sam Greydanus, November 2026) addresses handwriting as a sequence of pen movements rather than raster image generation. The earlier investigation reported a roughly six-million-parameter handwriting model, browser-local inference, a training corpus of approximately 496,000 words and 1,192 writer styles. Its handwriting corpus is primarily English; it is not a ready-to-use Chinese brush calligraphy model.

The central complementary distinction is that Calligraphy Engine determines **where and how glyphs relate spatially**, while PenGPT explores **how marks are written**.

### 1. Stroke representation

Consider extending the glyph artwork abstraction with a third representation alongside vector outlines and bitmaps. Illustrative types only:

```ts
interface StrokePoint {
  x: number;
  y: number;
  pressure?: number;
  tilt?: number;
  time?: number;
}
interface Stroke {
  points: StrokePoint[];
}
interface StrokeGlyph {
  type: "stroke";
  strokes: Stroke[];
}
// Future artwork union: VectorGlyph | BitmapGlyph | StrokeGlyph
```

Pressure, tilt and timing are proposed brush-specific extensions, not claims about PenGPT. Define normalized coordinates, pen-up boundaries, units, validation and resource versions before implementation. Do not infer true stroke order or pressure from a static outline without evidence. Stroke data can enable writing animation, controlled variation, brush rendering and eventually cross-character connections.

### 2. Motion tokenization

PenGPT's reported approach quantizes motion to eight grid directions plus pen-down/up states and uses byte-pair encoding to merge frequent motion sequences. Explore reversible trajectory encoding and reconstruction error before training. Chinese stroke categories (horizontal, vertical, left/right falling, turning, hook) may serve as structural priors, but should not be assumed to be optimal tokens. Compare direction quantization, learned sub-sequences and continuous trajectories; measure loss of curvature, small hooks and character legibility.

### 3. Context-aware glyph selection

A provider could accept optional context: preceding/following text, incoming/outgoing direction, available space, style ID and seed. Context can first rank licensed existing glyph variants using deterministic rules; neural generation is optional. Preserve text identity, reading order, resource provenance and locked placements. Do not silently substitute a different character. Keep existing providers usable without context.

### 4. Style learning

Separate composition style (axis drift, rhythm, spacing, negative space) from writing style (stroke weight, slant, curvature, proportions, connectivity). A future StyleProfile could summarize measured properties of reference works. Few-shot English handwriting adaptation does not establish that a few Chinese calligraphy images can reconstruct a complete writing style. Evaluate on held-out characters and works, and retain user consent and resource rights.

### 5. Data pipeline

PenGPT's reported scan-to-trajectory pipeline motivates a Chinese-specific dataset:

1. Acquire rights-cleared scans and record source, license and provenance.
2. Annotate text, reading order, columns and original page coordinates.
3. Extract glyph masks while preserving relationships to the original composition.
4. Recover or annotate stroke trajectories where justified; record uncertainty and distinguish inferred from captured trajectories.
5. Validate text, ink coverage, geometry and stroke order; reject or flag low-quality samples.
6. Store glyph variants, original layout, style metadata and dataset versions.

Static brush ink is ambiguous: overlap, flying white, bleeding and cursive connections complicate trajectory recovery. Prefer genuine online trajectory data for supervision when available. Split datasets by work/writer to reduce leakage; do not redistribute unlicensed scans or models.

### 6. Local-first inference

Keep the core deterministic and dependency-light. Load optional stroke renderers, glyph packs and models lazily; run expensive work in a worker where appropriate, cache versioned assets locally, provide cancellation and a deterministic non-model fallback. Benchmark download size, memory, latency and mobile behavior. Do not include model weights in the core bundle or require a server. Verify code, model and dataset licenses separately before reuse.

### 7. Data and evaluation before model complexity

Build representative samples and baselines before selecting a Transformer. Evaluate character fidelity, stroke topology, style consistency, ink collisions, whitespace, reading order, lock preservation, reproducibility and performance. Human visual review remains essential; proxy scores are not artistic judgments.

## Complementary projects

| Project | Potential lesson | Limitation |
|---|---|---|
| PenGPT | Motion sequences, tokenization, context, compact local inference | English handwriting is not Chinese brush calligraphy |
| Ink Ritual | Procedural brush rendering from Chinese stroke centerlines, fibers, taper and dry-brush effects | Rendering is not full composition; verify code and underlying glyph-data licenses |
| CalliMaster | Page-level layout-guided spatial planning | Research approach, not assumed to be an embeddable production SDK |
| Calligraphy Engine | Editable deterministic composition, glyph relationships, spatial constraints | Stroke generation remains future work |

## Proposed architecture

Studio / InkPoem → Composition Engine ↔ Context-aware Glyph Engine → Stroke & Ink Renderer.

The glyph engine may use fonts, collections or optional stroke providers. Composition can request a candidate fitting available space; the provider returns artwork and actual metrics; composition can then re-evaluate nearby placements. Bound iteration count, keep hard constraints, respect locks and provide diagnostics when no candidate fits. Rendering consumes final artwork and placement, never recomputes layout. Save resolved artwork/resource identity and versions for reproducibility rather than relying on seed alone.

## Suggested roadmap extension (proposal only)

Do not interrupt M0–M4 or introduce mandatory AI. Retain M6 integration and consider the following when the existing roadmap reaches advanced glyphs:

| Batch | Scope | Acceptance gate |
|---|---|---|
| M5-A | StrokeGlyph representation | Validated, versioned geometry; existing providers unaffected |
| M5-B | Chinese stroke resource provider | Rights-cleared fixtures, missing-character diagnostics |
| M5-C | Procedural brush renderer | Deterministic visual samples, SVG/Canvas compatibility as applicable |
| M5-D | Context-aware variants | Compare against context-free baseline; preserve text and locks |
| M5-E | Cross-glyph flow/connections | Optional, explicit representation; no unintended ink collisions |
| M7-A | Research dataset | Provenance, annotations, quality checks, held-out split |
| M7-B | Trajectory tokenization | Reconstruction and legibility benchmarks |
| M7-C | Small Chinese stroke model | Demonstrate improvement over deterministic baseline |
| M7-D | Browser-local inference | Measured size, latency, memory and fallback |
| M7-E | Personalized style adaptation | Consent, held-out evaluation, privacy and license checks |

M7 is exploratory, not a release promise. The near-term priority remains composition: flow, rhythm, spatial harmony and actual ink-aware collision detection. No changes to the active roadmap, public SDK, runtime dependencies or implementation are required by this note.
