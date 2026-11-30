import { strict as assert } from 'node:assert';
import { describe, it } from 'vitest';
import { composeArtwork, logicalBounds, type ArtworkOptions, type Rect } from '../src/index';
import { boundsTolerance } from '../src/core/geometry';
import { contentCandidates, preparePlanningArea } from '../src/composition/planner';

const square: ArtworkOptions = {
  format: 'square', text: '山', margins: { top: 1.1, right: 1.1, bottom: 1.1, left: 1.1 },
};
const roundedRect = (rect: Rect) => [rect.x, rect.y, rect.width, rect.height].map(value => Number(value.toFixed(6)));

function assertInside(outer: Rect, inner: Rect, epsilonX: number, epsilonY: number): void {
  assert.ok(inner.x >= outer.x - epsilonX && inner.y >= outer.y - epsilonY);
  assert.ok(inner.x + inner.width <= outer.x + outer.width + epsilonX);
  assert.ok(inner.y + inner.height <= outer.y + outer.height + epsilonY);
}

describe('planning geometry precision', () => {
  it('accepts an automatic seal with fractional margins and preserves a deterministic free area', () => {
    const options: ArtworkOptions = { ...square, reserve: ['seal'] };
    const result = composeArtwork(options);
    assert.deepEqual(composeArtwork(options), result);
    const { plan, document } = result;
    const seal = plan.reservedRegions[0]!;
    const epsilonX = boundsTolerance(plan.canvas.width);
    const epsilonY = boundsTolerance(plan.canvas.height);
    assert.equal(seal.id, 'auto:seal');
    assert.deepEqual(roundedRect(seal.rect), [1.1, 819.296, 179.604, 179.604]);
    assert.deepEqual(roundedRect(plan.contentArea), [1.1, 1.1, 997.8, 818.196]);
    assertInside(plan.safeArea, seal.rect, epsilonX, epsilonY);
    assertInside(plan.safeArea, plan.contentArea, epsilonX, epsilonY);
    assert.ok(plan.contentArea.y + plan.contentArea.height <= seal.rect.y + epsilonY);
    assertInside(plan.contentArea, logicalBounds(document.glyphs[0]!), epsilonX, epsilonY);
    // Do not allow the tolerated reservation overflow to extend candidate edges.
    for (const candidate of contentCandidates(preparePlanningArea(options))) {
      assertInside(plan.safeArea, candidate, epsilonX, epsilonY);
      assert.ok(candidate.y + candidate.height <= plan.safeArea.y + plan.safeArea.height);
    }
  });

  it('accepts adjacent decimal reservations but rejects real overlaps', () => {
    const options: ArtworkOptions = {
      ...square, regions: [
        { id: 'a', kind: 'seal', rect: { x: 110.9, y: 110.9, width: 17.3, height: 17.3 } },
        { id: 'b', kind: 'seal', rect: { x: 128.2, y: 110.9, width: 20, height: 17.3 } },
        { id: 'c', kind: 'seal', rect: { x: 110.9, y: 128.2, width: 17.3, height: 20 } },
      ],
    };
    assert.equal(composeArtwork(options).plan.reservedRegions.length, 3);
    const [a, b, c] = options.regions!;
    assert.throws(() => composeArtwork({ ...options, regions: [a!, { ...b!, rect: { ...b!.rect, x: 128.199 } }] }), { code: 'INVALID_INPUT' });
    assert.throws(() => composeArtwork({ ...options, regions: [a!, { ...c!, rect: { ...c!.rect, y: 128.199 } }] }), { code: 'INVALID_INPUT' });
  });

  it('retains a candidate that touches a fractional reservation edge', () => {
    const options: ArtworkOptions = {
      ...square, margins: { top: 80, right: 80, bottom: 80, left: 80.1 },
      regions: [{ id: 'right', kind: 'inscription', rect: { x: 336.2, y: 80, width: 583.8, height: 840 } }],
    };
    const { plan, document } = composeArtwork(options);
    assert.deepEqual(roundedRect(plan.contentArea), [80.1, 80, 256.1, 840]);
    assertInside(plan.contentArea, logicalBounds(document.glyphs[0]!), boundsTolerance(1000), boundsTolerance(1000));
  });

  it('still rejects material overflow on all four edges', () => {
    const rects: Rect[] = [
      { x: 1.099, y: 80, width: 20, height: 20 },
      { x: 80, y: 1.099, width: 20, height: 20 },
      { x: 978.901, y: 80, width: 20, height: 20 },
      { x: 80, y: 978.901, width: 20, height: 20 },
    ];
    for (const rect of rects) {
      assert.throws(() => composeArtwork({ ...square, regions: [{ id: 'bad', kind: 'seal', rect }] }), { code: 'INVALID_INPUT' });
    }
  });

  it('does not erase genuinely overlapping thin reservations or use absolute slack on tiny canvases', () => {
    const rect = { x: 0.01, y: 0.01, width: 1e-10, height: 20 };
    const options: ArtworkOptions = { format: 'square', text: '山', margins: { top: 0, right: 0, bottom: 0, left: 0 } };
    assert.throws(() => composeArtwork({ ...options, regions: [{ id: 'a', kind: 'seal', rect }, { id: 'b', kind: 'seal', rect }] }), { code: 'INVALID_INPUT' });
    assert.throws(() => composeArtwork({ ...options, format: 'custom', canvas: { width: 1e-6, height: 1e-6 }, fontSize: 1e-7,
      regions: [{ id: 'bad', kind: 'seal', rect: { x: -1e-12, y: 0, width: 1e-7, height: 1e-7 } }],
    }), { code: 'INVALID_INPUT' });
  });
});
