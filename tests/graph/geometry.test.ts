import { describe, expect, it } from "vitest";
import { arcPath, nodeRadius, Point } from "../../src/graph/geometry";

const ARC = /^M(\S+),(\S+) A(\S+),(\S+) 0 ([01]) ([01]) (\S+),(\S+)$/;

function parse(path: string) {
  const m = path.match(ARC);
  if (!m) throw new Error(`not an arc: ${path}`);
  const [x0, y0, r, , largeArc, sweep, x1, y1] = m.slice(1).map(Number);
  return { start: { x: x0, y: y0 }, end: { x: x1, y: y1 }, r, largeArc, sweep };
}

/** Centre of a circular SVG arc, read from its own flags (SVG spec, appendix F.6.5). */
function arcCentre({ start: p0, end: p1, r, largeArc, sweep }: ReturnType<typeof parse>): Point {
  const hx = (p0.x - p1.x) / 2;
  const hy = (p0.y - p1.y) / 2;
  const d2 = hx * hx + hy * hy;
  const sign = largeArc !== sweep ? 1 : -1;
  const coef = sign * Math.sqrt(Math.max(0, (r * r - d2) / d2));
  return { x: coef * hy + (p0.x + p1.x) / 2, y: -coef * hx + (p0.y + p1.y) / 2 };
}

/** > 0 when p is left of the line a→b, < 0 when right. */
function side(a: Point, b: Point, p: Point) {
  return Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
}

const A = { x: 0, y: 0 };
const B = { x: 300, y: 100 };

describe("arcPath", () => {
  it("draws a curve (fancy line), not a straight line", () => {
    expect(arcPath(A, 20, B, 20)).toMatch(ARC);
  });

  it("starts at the edge of the source circle and stops before the target circle for the arrowhead", () => {
    const { start, end } = parse(arcPath(A, 20, B, 30));
    expect(Math.hypot(start.x - A.x, start.y - A.y)).toBeCloseTo(20);
    expect(Math.hypot(end.x - B.x, end.y - B.y)).toBeCloseTo(32);
  });

  it("bends A→B and B→A to opposite sides, so arrows to and from never overlap", () => {
    const ab = parse(arcPath(A, 20, B, 20));
    const ba = parse(arcPath(B, 20, A, 20));
    const sideAB = side(A, B, arcCentre(ab));
    const sideBA = side(A, B, arcCentre(ba));
    expect(sideAB).not.toBe(0);
    expect(sideAB).toBe(-sideBA);
  });

  it("returns an empty path while positions are unknown or equal", () => {
    expect(arcPath({ x: NaN, y: 0 }, 20, B, 20)).toBe("");
    expect(arcPath(A, 20, A, 20)).toBe("");
  });
});

describe("nodeRadius", () => {
  it("grows with value and treats unknown values as 1", () => {
    expect(nodeRadius(null, 32)).toBe(18);
    expect(nodeRadius(0, 32)).toBe(18);
    expect(nodeRadius(1024, 32)).toBe(28);
  });
});
