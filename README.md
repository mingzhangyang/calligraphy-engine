# Calligraphy Engine

**Make text flow like calligraphy.** Calligraphy Engine is a TypeScript SDK for transforming Chinese text into editable spatial compositions, accompanied by Calligraphy Studio, a local web workbench. It explores continuous flow, rhythm, balance and whitespace rather than conventional typesetting or brush simulation.

书法章法引擎：用计算方法探索竖排文字的行气、疏密与空间构成。Studio 是独立的本地创作与算法验证工作台。目标：把中文文本生成为章法可信、可编辑的完整书法作品——字形来自授权书法字体，引擎负责字与字、行与行的空间关系、落款与钤印。

## Status

M2-C adds six configurable, font-independent composition presets: formal, spacious, flowing, rhythmic, archaic and unrestrained. A continuous bounded axis guides placement and rotation; a shared smooth signal couples size and spacing. The document stores placements; the renderer does not calculate layout. The bundled Studio uses system fonts, so glyph shapes and their visual bounds vary by device. Logical squares are **not** real ink collision detection.

M1-A adds a glyph provider interface with resource/license metadata and explicit missing-glyph handling, plus SDK SVG and Canvas renderers. No font or concrete provider is bundled. M1-B adds versioned document validation and JSON serialization. M2-A adds rectangular artwork presets, global column planning, adjustable margins and explicit inscription/seal reservations.

Composition currently treats every glyph as an identical em square. The next milestone, M3, makes composition glyph-aware: a licensed calligraphic font, measured ink metrics, metric-driven placement, calibrated presets and complete artworks with inscription and seal mark. **Before v0.1 there is no compatibility promise** for the document schema, API or stored coordinates. See the [roadmap](docs/ROADMAP.md) for the v0.1 definition of done.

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

The framework-independent SDK owns layout and data; Studio consumes its public API. Providers, renderers and future editors depend on documented contracts, not on Studio or any downstream application. Measured glyph ink metrics, supplied by adapters, are the planned input to composition; applications own their assets and visual effects. Read [design](docs/DESIGN.md), [algorithms](docs/ALGORITHMS.md), and [glyph providers](docs/GLYPH-PROVIDERS.md). Fixed layout vectors and visual samples live in `fixtures/`. After an intentional algorithm change, regenerate them with `npm run fixtures:reproducibility`, `npm run fixtures:planning` and `npm run fixtures:styles`, and review the visual difference in the PR.

## License

Code is [MIT](LICENSE). Fonts and other artistic assets require separate licenses. No fonts or historical glyphs are distributed.
