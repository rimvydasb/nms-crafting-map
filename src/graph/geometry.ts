export type Point = { readonly x: number; readonly y: number };

/** Radius of the circle drawn around an item: bigger for more valuable items. */
export function nodeRadius(value: number | null, iconSize: number): number {
  const v = value && value > 0 ? value : 1;
  return Math.log2(v) + iconSize / 2 + 2;
}

/** Extra gap so the arrowhead does not overlap the target circle. */
const ARROW_GAP = 2;

/**
 * SVG path for a link: a curved arc from the edge of the source circle to the edge of the target circle.
 * All links are drawn this way ("fancy lines"). Because the arc always bends the same way relative to
 * its direction, A→B and B→A bend to opposite sides and never overlap.
 * Returns "" while positions are not known yet.
 */
export function arcPath(source: Point, sourceRadius: number, target: Point, targetRadius: number): string {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance === 0) {
    return "";
  }
  const x0 = source.x + (sourceRadius * dx) / distance;
  const y0 = source.y + (sourceRadius * dy) / distance;
  const r1 = targetRadius + ARROW_GAP;
  const x1 = target.x - (r1 * dx) / distance;
  const y1 = target.y - (r1 * dy) / distance;
  return `M${x0},${y0} A${distance},${distance} 0 0 0 ${x1},${y1}`;
}
