/** Routes use current stage rectangles, including entrances and replaced content. */
export interface SceneRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Point {
  x: number;
  y: number;
}
function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Incomplete connection route.');
  return value;
}
const clearance = 12;
const same = (a: Point, b: Point) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
function ports(r: SceneRect, peer: SceneRect): Array<{ at: Point; outside: Point }> {
  // A wide layer can connect directly above a narrower participant underneath.
  const verticalX =
    peer.x >= r.x && peer.x + peer.w <= r.x + r.w ? peer.x + peer.w / 2 : r.x + r.w / 2;
  return [
    {
      at: { x: r.x + r.w, y: r.y + r.h / 2 },
      outside: { x: r.x + r.w + clearance, y: r.y + r.h / 2 },
    },
    { at: { x: r.x, y: r.y + r.h / 2 }, outside: { x: r.x - clearance, y: r.y + r.h / 2 } },
    {
      at: { x: verticalX, y: r.y + r.h },
      outside: { x: verticalX, y: r.y + r.h + clearance },
    },
    { at: { x: verticalX, y: r.y }, outside: { x: verticalX, y: r.y - clearance } },
  ];
}
function crosses(a: Point, b: Point, r: SceneRect): boolean {
  if (Math.abs(a.y - b.y) < 0.01)
    return (
      a.y > r.y + 0.1 &&
      a.y < r.y + r.h - 0.1 &&
      Math.max(a.x, b.x) > r.x + 0.1 &&
      Math.min(a.x, b.x) < r.x + r.w - 0.1
    );
  return (
    a.x > r.x + 0.1 &&
    a.x < r.x + r.w - 0.1 &&
    Math.max(a.y, b.y) > r.y + 0.1 &&
    Math.min(a.y, b.y) < r.y + r.h - 0.1
  );
}
function simplified(points: Point[]): Point[] {
  const unique = points.filter((p, i) => i === 0 || !same(p, required(points[i - 1])));
  return unique.filter((p, i) => {
    const a = unique[i - 1],
      b = unique[i + 1];
    const collinear =
      a !== undefined &&
      b !== undefined &&
      ((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y));
    const continues =
      a !== undefined &&
      b !== undefined &&
      (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y) >= 0;
    return !collinear || !continues;
  });
}
function rounded(points: Point[], blockers: readonly SceneRect[]): string {
  let d = `M${required(points[0]).x},${required(points[0]).y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = required(points[i - 1]),
      p = required(points[i]),
      b = required(points[i + 1]);
    const incoming = Math.hypot(p.x - a.x, p.y - a.y),
      outgoing = Math.hypot(b.x - p.x, b.y - p.y);
    const radius = Math.min(7, incoming / 2, outgoing / 2);
    const before = {
      x: p.x + ((a.x - p.x) * radius) / incoming,
      y: p.y + ((a.y - p.y) * radius) / incoming,
    };
    const after = {
      x: p.x + ((b.x - p.x) * radius) / outgoing,
      y: p.y + ((b.y - p.y) * radius) / outgoing,
    };
    // The quadratic stays inside its control triangle. Keep a square bend if the
    // enclosing box could cut across a neighbour even though both legs are clear.
    const x = Math.min(before.x, p.x, after.x),
      y = Math.min(before.y, p.y, after.y);
    const bend = {
      x,
      y,
      w: Math.max(before.x, p.x, after.x) - x,
      h: Math.max(before.y, p.y, after.y) - y,
    };
    if (blockers.some((r) => overlaps(r, bend))) {
      d += ` L${p.x},${p.y}`;
      continue;
    }
    d += ` L${before.x},${before.y} Q${p.x},${p.y} ${after.x},${after.y}`;
  }
  const end = required(points.at(-1));
  return `${d} L${end.x},${end.y}`;
}
export function connectionRoute(
  a: SceneRect,
  b: SceneRect,
  obstacles: readonly SceneRect[],
  branch = false,
): string {
  // A point is still a valid guide anchor. Two intersecting blocks cannot share a port.
  if (a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 && overlaps(a, b)) return '';
  const centre = a.x + a.w / 2;
  const target = b.x + b.w / 2;
  const gap = b.y - (a.y + a.h);
  if (branch && gap >= 2 * clearance && Math.abs(centre - target) > clearance) {
    // Split at the predicate, so each outcome has its own labelled horizontal lane.
    const start = { x: centre + (Math.sign(target - centre) * a.w) / 4, y: a.y + a.h };
    const middle = start.y + gap / 2;
    const points = simplified([
      start,
      { x: start.x, y: middle },
      { x: target, y: middle },
      { x: target, y: b.y },
    ]);
    if (
      points.every(
        (p, i) => i === 0 || obstacles.every((r) => !crosses(required(points[i - 1]), p, r)),
      )
    )
      return rounded(points, obstacles);
  }
  const all = [a, b, ...obstacles];
  const xs = all.flatMap((r) => [r.x - clearance, r.x + r.w + clearance]);
  const ys = all.flatMap((r) => [r.y - clearance, r.y + r.h + clearance]);
  const horizontal = b.x >= a.x + a.w || a.x >= b.x + b.w;
  const preferredA = horizontal ? (b.x >= a.x ? 0 : 1) : b.y >= a.y ? 2 : 3;
  const preferredB = horizontal ? (b.x >= a.x ? 1 : 0) : b.y >= a.y ? 3 : 2;
  let best: Point[] | undefined,
    score = Infinity;
  for (const [i, from] of ports(a, b).entries())
    for (const [j, to] of ports(b, a).entries()) {
      const p = from.outside,
        q = to.outside;
      const middles = [
        [p, { x: q.x, y: p.y }, q],
        [p, { x: p.x, y: q.y }, q],
        ...xs.map((x) => [p, { x, y: p.y }, { x, y: q.y }, q]),
        ...ys.map((y) => [p, { x: p.x, y }, { x: q.x, y }, q]),
      ];
      for (const middle of middles) {
        const points = simplified([from.at, ...middle, to.at]);
        if (
          points.some(
            (point, k) => k > 0 && all.some((r) => crosses(required(points[k - 1]), point, r)),
          )
        )
          continue;
        const length = points.reduce(
          (sum, p, k) =>
            k
              ? sum + Math.hypot(p.x - required(points[k - 1]).x, p.y - required(points[k - 1]).y)
              : 0,
          0,
        );
        const cost =
          length +
          (points.length - 2) * 14 +
          (i === preferredA ? 0 : 20) +
          (j === preferredB ? 0 : 20);
        if (cost < score) {
          best = points;
          score = cost;
        }
      }
    }
  // Overlapping objects have no unambiguous external route; no misleading wire.
  return best ? rounded(best, obstacles) : '';
}
export function overlaps(a: SceneRect, b: SceneRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Convert an effect measurement or DOMRect without changing coordinate space. */
export function sceneRect({ x, y, width, height }: Point & Size): SceneRect {
  return { x, y, w: width, h: height };
}
interface Size {
  width: number;
  height: number;
}
/** Sample an SVG path or an author-defined curve. All inputs share one stage in CSS pixels. */
export function placeLabel(
  pointAt: (fraction: number) => Point,
  metrics: Size,
  stage: Size,
  blockers: readonly SceneRect[],
  placement: 'start' | 'middle' | 'end' = 'middle',
): { x: number; y: number; bounds: SceneRect } | undefined {
  if (
    ![metrics.width, metrics.height, stage.width, stage.height].every(
      (v) => Number.isFinite(v) && v > 0,
    )
  )
    return undefined;
  const fractions =
    placement === 'end'
      ? [0.86, 0.75, 0.65, 0.56, 0.5, 0.35, 0.2]
      : placement === 'start'
        ? [0.14, 0.25, 0.35, 0.44, 0.5, 0.65, 0.8]
        : [0.5, 0.35, 0.65, 0.2, 0.8];
  for (const fraction of fractions) {
    const p = pointAt(fraction);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    for (const [x, y] of [
      [p.x - metrics.width / 2, p.y - metrics.height - 10],
      [p.x - metrics.width / 2, p.y + 10],
      [p.x + 10, p.y - metrics.height / 2],
      [p.x - metrics.width - 10, p.y - metrics.height / 2],
    ] as const) {
      const bounds = { x: x - 3, y: y - 3, w: metrics.width + 6, h: metrics.height + 6 };
      if (
        bounds.x < 0 ||
        bounds.y < 0 ||
        bounds.x + bounds.w > stage.width ||
        bounds.y + bounds.h > stage.height ||
        blockers.some((r) => overlaps(bounds, r))
      )
        continue;

      return { x, y, bounds };
    }
  }
  return undefined;
}
