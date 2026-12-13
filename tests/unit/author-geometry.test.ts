import { it, expect } from 'vitest';
import { connectionRoute, placeLabel, sceneRect } from '../../src/composition-route.js';
it('author geometry detours around an obstacle or reports no route', () => {
  const a = sceneRect({ x: 0, y: 50, width: 40, height: 40 });
  const b = { ...a, x: 200 };
  const obstacle = { ...a, x: 90, y: 30, h: 80 };
  const route = connectionRoute(a, b, [obstacle]);
  expect(route).toMatch(/,18\b|,122\b/);
  expect(connectionRoute(a, b, [{ x: -1, y: -1, w: 300, h: 200 }])).toBe('');
});
it('author geometry moves a label off an occupied lane and declines impossible fits', () => {
  const point = (u: number) => ({ x: u * 200, y: 40 });
  const size = { width: 30, height: 10 },
    stage = { width: 200, height: 100 };
  const label = placeLabel(point, size, stage, [{ x: 80, y: 0, w: 40, h: 40 }]);
  expect(label).toMatchObject({ x: 85, y: 50 });
  expect(placeLabel(point, size, stage, [{ x: 0, y: 0, w: 200, h: 100 }])).toBeUndefined();
  expect(placeLabel(point, size, stage, [], 'end')?.x).toBe(157);
});
it('author geometry keeps a square bend when rounding would cut into a neighbour', () => {
  const route = connectionRoute(
    { x: 0, y: 0, w: 40, h: 40 },
    { x: 100, y: 120, w: 40, h: 40 },
    [{ x: 31, y: 75, w: 4, h: 4 }],
    true,
  );
  expect(route).toContain('L30,80 L113,80 Q120,80');
});
