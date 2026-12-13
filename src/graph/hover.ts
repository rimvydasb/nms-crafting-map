import { selectAll } from "d3";
import { TooltipRenderer } from "../UI/tooltip";
import { ViewLink } from "./viewModel";
import { PathEl } from "../model/d3";

const tooltip = new TooltipRenderer();

/** Links that belong to the same recipe as the hovered link are highlighted together. */
function shareRecipe(a: ViewLink, b: ViewLink) {
  return a.recipes.some((ra) => b.recipes.some((rb) => ra.id === rb.id));
}

export function bindMouseOverLink(links: PathEl<ViewLink>) {
  const groupOf = (d: ViewLink) => links.filter((l) => shareRecipe(l, d));

  const hoverableLinks = selectAll<never, ViewLink>("svg .linkHovers path");

  hoverableLinks.on("mouseover", function (event: MouseEvent, d) {
    groupOf(d).classed("hover", true);
    tooltip.show(event.x, event.y, d.recipes);
  });

  hoverableLinks.on("mouseout", function (_, d) {
    groupOf(d).classed("hover", false);
    tooltip.hide();
  });
}
