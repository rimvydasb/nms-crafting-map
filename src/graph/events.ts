import { GEl, SVGEl } from "../model/d3";
import { D3ZoomEvent, drag, select, zoom } from "d3";
import { ViewNode } from "./viewModel";
import { clamp } from "../utils";

const height = window.innerHeight;
const width = window.innerWidth;

export function bindZoomAndPan(svg: SVGEl, viewPort: GEl) {
  function handleZoom(e: D3ZoomEvent<SVGSVGElement, unknown>) {
    viewPort.attr("transform", e.transform.toString());
  }

  svg.call(zoom().on("zoom", handleZoom) as never);
}

/**
 * Dragging an element pins it where it is dropped.
 * `onMove` runs on every move, `onPinned` once when a drag that moved the element ends.
 */
export function bindDragAndDrop(nodes: GEl<ViewNode>, onMove: () => void, onPinned: (d: ViewNode) => void) {
  let moved = false;
  nodes.call(
    drag<SVGGElement, ViewNode>()
      .on("start", () => {
        moved = false;
      })
      .on("drag", function (event: MouseEvent, d: ViewNode) {
        moved = true;
        d.fx = clamp(event.x, 0, width);
        d.fy = clamp(event.y, 0, height);
        select(this).classed("fixed", true);
        onMove();
      })
      .on("end", (_, d: ViewNode) => {
        if (moved) {
          onPinned(d);
        }
      }),
  );
}

/** A plain click or tap selects the element. A drag does not: d3-drag suppresses the click after a move. */
export function bindSelectNode(nodes: GEl<ViewNode>, onSelect: (d: ViewNode) => void) {
  nodes.on("click", (_, d: ViewNode) => onSelect(d));
}
