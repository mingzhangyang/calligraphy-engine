# Calligraphy Engine

**Make text flow like calligraphy.** Calligraphy Engine is a TypeScript SDK for transforming Chinese text into editable spatial compositions, accompanied by Calligraphy Studio, a local web workbench. It explores continuous flow, rhythm, balance and whitespace rather than conventional typesetting or brush simulation.

书法章法引擎：用计算方法探索竖排文字的行气、疏密与空间构成。Studio 是独立的本地创作与算法验证工作台。

## Status

M2-B builds on the early prototype: deterministic right-to-left vertical columns, three simple composition styles, explicit line breaks, Unicode grapheme segmentation, logical-bound diagnostics, SVG preview and debug guides. A continuous bounded axis guides placement and rotation; a shared smooth signal couples size and spacing. The document stores placements; the renderer does not calculate layout. The bundled Studio uses system fonts, so glyph shapes and their visual bounds vary by device. Logical squares are **not** real ink collision detection.

M1-A adds a glyph provider interface with resource/license metadata and explicit missing-glyph handling, plus SDK SVG and Canvas renderers. No font or concrete provider is bundled. M1-B adds versioned document validation and JSON serialization. M2-A adds rectangular artwork presets, global column planning, adjustable margins and explicit inscription/seal reservations. Planned, not yet implemented: font parsing and asset verification, ink geometry and avoidance, global optimization, contextual glyph selection, per-glyph editing/locking, document save/load UI and undo/redo. See the [roadmap](docs/ROADMAP.md).

## Quick start

Requires Node.js 20.19+ and npm. From the repository root:

```sh
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npm run dev
```

Open the local Vite URL printed by the last command. Studio runs locally without a backend or remote model. Enter text; each explicit line becomes a column read top-to-bottom, right-to-left. Choose an artwork format and style, adjust margins, size, reservations and seed, inspect debug guides, or export a clean SVG. The couplet preset requires two non-empty lines. Overlong columns produce a diagnostic; M0 does not auto-wrap or shrink.

## SDK

The workspace package is `@calligraphy-engine/engine` (not yet published). Build it with `npm run build -w @calligraphy-engine/engine` and import its public API from a workspace or a local installation:

```ts
import { composeArtwork, ComposeError, renderSVG, serializeDocument, deserializeDocument } from '@calligraphy-engine/engine';

try {
  const { document, plan } = composeArtwork({
    text: '行到水窮處\n坐看雲起時',
    format: 'hanging-scroll',
    reserve: ['inscription', 'seal'],
    style: 'flowing',
    seed: 2026,
    fontSize: 96,
    margins: { top: 80, right: 80, bottom: 80, left: 80 },
  });
  const svg = renderSVG(document, { fontFamily: 'serif' });
  const saved = serializeDocument(document);
  const restored = deserializeDocument(saved); // validates without changing positions
  console.log(svg, restored.glyphs.length, plan.reservedRegions);
} catch (error) {
  if (error instanceof ComposeError) console.error(error.code, error.message);
  else throw error;
}
```

The returned `plan` is separate from the schema 1 document. Saving the document preserves placements but not format, individual margins or reservations; retain planning options separately if needed. Fan geometry, actual inscriptions and seals are not implemented.

For untrusted objects, `validateDocument` returns a detached snapshot or structured issues. Unknown schema versions are rejected; schema 1 is the first format and has no legacy migration.

The SDK also exports `renderCanvas` for a caller-owned 2D context and `resolveGlyphs` for explicit provider resolution. See [glyph providers](docs/GLYPH-PROVIDERS.md) for missing-glyph and licensing behavior. System-font rendering cannot establish glyph coverage.

For a fixed engine and Unicode segmentation implementation, input and seed reproduce layout. M2-B intentionally changes new compositions and records engine version `0.0.0-m2b`; existing saved placements are preserved. The pure core works in Node and browsers that support `Intl.Segmenter`; rendering is platform-specific and system fonts preclude pixel-identical output. [Document format](docs/DOCUMENT-FORMAT.md) explains coordinate and Unicode conventions.

## Architecture

`text + settings → engine composition → document → Studio SVG`

The framework-independent SDK owns layout and data; Studio consumes its public API. Providers, renderers and future editors depend on documented contracts, not on Studio or InkPoem. Read [design](docs/DESIGN.md), [algorithms](docs/ALGORITHMS.md), and [glyph providers](docs/GLYPH-PROVIDERS.md). Fixed samples for future visual regression live in `fixtures/`.

## License

Code is [MIT](LICENSE). Fonts and other artistic assets require separate licenses. No fonts or historical glyphs are distributed.
