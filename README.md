# Calligraphy Engine

**Make text flow like calligraphy.** Calligraphy Engine is a TypeScript SDK for transforming Chinese text into editable spatial compositions, accompanied by Calligraphy Studio, a local web workbench. It explores continuous flow, rhythm, balance and whitespace rather than conventional typesetting or brush simulation.

书法章法引擎：用计算方法探索竖排文字的行气、疏密与空间构成。Studio 是独立的本地创作与算法验证工作台。后续计划以共享字形几何为基础，提供独立的书法与篆刻章法策略，为 Chinese Seal 和 InkPoem 等创作应用提供 SDK 能力。

## Status

M2-C adds six configurable, font-independent composition presets: formal, spacious, flowing, rhythmic, archaic and unrestrained. A continuous bounded axis guides placement and rotation; a shared smooth signal couples size and spacing. The document stores placements; the renderer does not calculate layout. The bundled Studio uses system fonts, so glyph shapes and their visual bounds vary by device. Logical squares are **not** real ink collision detection.

M1-A adds a glyph provider interface with resource/license metadata and explicit missing-glyph handling, plus SDK SVG and Canvas renderers. No font or concrete provider is bundled. M1-B adds versioned document validation and JSON serialization. M2-A adds rectangular artwork presets, global column planning, adjustable margins and explicit inscription/seal reservations. Planned, not yet implemented: font parsing and asset verification, ink geometry and avoidance, bounded local optimization, a dedicated whole-seal strategy, contextual glyph selection, per-glyph editing/locking, document save/load UI and undo/redo. M3-A is the next batch; Chinese Seal is an early design and acceptance target, not a current SDK consumer. The seal strategy is planned for M3-D, with production integration after a versioned SDK release. See the [roadmap](docs/ROADMAP.md).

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
    styleProfile: { baseSpacing: 0.18, axisDrift: 0.22 }, // em units; other values use the preset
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

The returned `plan` is separate from the document. Saving preserves placements and the resolved style profile but not format, individual margins or reservations; retain planning options separately if needed. Fan geometry, actual inscriptions and seals are not implemented.

For untrusted objects, `validateDocument` returns a detached snapshot or structured issues. Schema 1 and 2 documents both load without repositioning. `migrateDocument` explicitly upgrades schema 1 to 2 and marks its unrecorded profile as unknown; unsupported versions are rejected.

The SDK also exports `renderCanvas` for a caller-owned 2D context and `resolveGlyphs` for explicit provider resolution. See [glyph providers](docs/GLYPH-PROVIDERS.md) for missing-glyph and licensing behavior. System-font rendering cannot establish glyph coverage.

For a fixed engine and Unicode segmentation implementation, input, style profile and seed reproduce layout. M2-C records engine version `0.0.0-m2c`; the three original presets retain their M2-B fixed-sample geometry. The pure core works in Node and browsers that support `Intl.Segmenter`; rendering is platform-specific and system fonts preclude pixel-identical output. [Style controls](docs/ALGORITHMS.md#m2-c-style-system) and [document format](docs/DOCUMENT-FORMAT.md) explain parameters and compatibility.

## Architecture

`text + settings → engine composition → document → Studio SVG`

The framework-independent SDK owns layout and data; Studio consumes its public API. Providers, renderers and future editors depend on documented contracts, not on Studio, Chinese Seal or InkPoem. Shared ink geometry and distinct calligraphy/seal composition strategies are the planned architecture; applications own their assets and visual effects. Read [design](docs/DESIGN.md), [algorithms](docs/ALGORITHMS.md), and [glyph providers](docs/GLYPH-PROVIDERS.md). Fixed samples for future visual regression live in `fixtures/`.

## License

Code is [MIT](LICENSE). Fonts and other artistic assets require separate licenses. No fonts or historical glyphs are distributed.
