import { bindDragAndDrop, bindSelectNode, bindZoomAndPan } from "./events.js";
import { D3Simulation } from "./D3Simulation";
import { ViewData, ViewLink, ViewNode } from "./viewModel";
import { arcPath, nodeRadius } from "./geometry";
import { Config } from "../model/config";
import { bindMouseOverLink } from "./hover";
import { GEl, PathEl, SVGEl } from "../model/d3";
import { create, Selection } from "d3";
import { D3StarsRenderer } from "./D3StarsRenderer";

export class D3Renderer {
  private viewPortEl!: GEl;
  private svgEl!: SVGEl;
  private links?: PathEl<ViewLink>;
  private linkHovers?: PathEl<ViewLink>;
  private nodesEl?: GEl<ViewNode>;

  private readonly config: Config;
  private readonly simulation: D3Simulation;
  private readonly stars: D3StarsRenderer;
  private handlers: RendererHandlers = { onSelect: () => {}, onPinned: () => {} };

  constructor(config: Config) {
    this.config = config;
    this.simulation = new D3Simulation(config);
    this.stars = new D3StarsRenderer(config.starsAnimation, this.simulation);
    this.simulation.onTick(() => this.tick());
    this.build();
  }

  private build() {
    this.svgEl = buildSvg(this.config);
    addDefsToSvg(this.svgEl);
    this.viewPortEl = this.svgEl.append("g").attr("id", "view-port") as GEl;
    this.stars.build(this.viewPortEl);
    bindZoomAndPan(this.svgEl, this.viewPortEl);
  }

  get htmlEl() {
    return this.viewPortEl.node()?.parentNode as ParentNode;
  }

  refresh({ links, nodes }: ViewData) {
    this.updateLinks(links);
    this.updateNodes(nodes);
    this.simulation.resetData(nodes, links);
  }

  private updateNodes(nodes: ViewNode[]) {
    this.nodesEl?.on(".", null);
    this.nodesEl?.remove();
    this.nodesEl = buildNodes(this.config, this.viewPortEl, nodes);
    bindDragAndDrop(
      this.nodesEl,
      () => this.restartSimulation(),
      (d) => this.handlers.onPinned(d),
    );
    bindSelectNode(this.nodesEl, (d) => this.handlers.onSelect(d));
  }

  /** Call after fx/fy of nodes changed outside of a drag: updates the pinned look and moves the nodes. */
  updatePins() {
    this.nodesEl?.classed("fixed", isPinned);
    this.restartSimulation();
  }

  private restartSimulation() {
    this.simulation.restart();
    this.stars.removeStars();
  }

  private updateLinks(links: ViewLink[]) {
    this.links?.on(".", null);
    this.links?.remove();
    this.links = buildLinks(this.viewPortEl, links, "links");
    this.linkHovers = buildLinks(this.viewPortEl, links, "linkHovers");
    bindMouseOverLink(this.links);
    this.stars.updateLinks(links);
  }

  private tick() {
    this.links?.attr("d", (d) => plotLinkD(this.config, d));
    this.linkHovers?.attr("d", (d) => plotLinkD(this.config, d));
    this.nodesEl?.attr("transform", (d) => `translate(${d.x},${d.y})`);
  }

  on(handlers: RendererHandlers) {
    this.handlers = handlers;
  }
}

export type RendererHandlers = {
  /** An element was clicked or tapped. */
  onSelect: (node: ViewNode) => void;
  /** An element was pinned by dragging it. */
  onPinned: (node: ViewNode) => void;
};

export function isPinned(node: ViewNode): boolean {
  return node.fx != null || node.fy != null;
}

function buildSvg({ width, height }: Config): SVGEl {
  return create("svg").attr("id", "nms-graph").attr("viewBox", [0, 0, width, height]);
}

function addDefsToSvg(svg: SVGEl) {
  const defs = svg.append("defs");

  defs
    .append("marker")
    .attr("id", `arrow-basic`)
    .attr("viewBox", "0 -5 10 10")
    .attr("refX", 8)
    .attr("refY", 0)
    .attr("markerWidth", 4)
    .attr("markerHeight", 4)
    .attr("orient", "auto")
    .append("path")
    .attr("fill", `#7f7f7f`)
    .attr("d", "M0,-5L10,0L0,5");

  defs
    .append("marker")
    .attr("id", `arrow-highlight`)
    .attr("viewBox", "0 -5 10 10")
    .attr("refX", 8)
    .attr("refY", 0)
    .attr("markerWidth", 4)
    .attr("markerHeight", 4)
    .attr("orient", "auto")
    .append("path")
    .attr("fill", `#f8bc63`)
    .attr("d", "M0,-5L10,0L0,5");

  radialGradients(defs);
  return svg;
}

function appendChildGEl(parent: GEl, className: string) {
  let el: GEl = parent.select("." + className);
  if (el.empty()) {
    el = parent.append("g").classed(className, true);
  }
  return el;
}

function buildLinks(svg: GEl, data: ViewLink[] = [], className: string) {
  return appendChildGEl(svg, className)
    .selectAll("path")
    .data(data, (d) => (d as ViewLink).key)
    .join("path") as unknown as PathEl<ViewLink>;
}

function radialGradients(el: Selection<SVGDefsElement, undefined, null, undefined>) {
  const grad = el
    .append("radialGradient")
    .attr("id", "grad")
    .attr("gradientUnits", "objectBoundingBox")
    .attr("gradientTransform", `matrix(10,0,0,0.5,-5,.25)`);

  grad.append("stop").attr("id", "stop0").attr("offset", 0);
  grad.append("stop").attr("id", "stop1").attr("offset", 1);

  const gradFixed = grad.clone().attr("id", "gradFixed").attr("gradientTransform", `matrix(10,0,0,1,-5,0)`);

  gradFixed.append("stop").attr("id", "stop2").attr("offset", 0);
  gradFixed.append("stop").attr("id", "stop3").attr("offset", 1);
}

function buildNodes({ iconSize }: Config, svg: GEl, data: ViewNode[] = []) {
  const node = appendChildGEl(svg, "nodes")
    .selectAll(".node")
    .data(data, (d) => (d as ViewNode).item.id)
    .join("g")
    .classed("node", true)
    .classed("fixed", isPinned) as GEl<ViewNode>;

  node.append("circle").attr("r", (d) => nodeRadius(d.item.value, iconSize));
  node
    .append("svg:image")
    .attr("xlink:href", (d) => `assets/${d.item.image}`)
    .attr("x", iconSize / -2)
    .attr("y", iconSize / -2)
    .attr("width", iconSize)
    .attr("height", iconSize);
  const text = node
    .append("text")
    .attr("text-anchor", "middle")
    .attr("x", 0)
    .attr("y", -iconSize / 2)
    .text((d) => d.item.name);
  text.clone(true).attr("fill", "none").attr("stroke", "white").attr("stroke-width", 3);
  text.raise();

  const value = node
    .append("text")
    .attr("text-anchor", "middle")
    .attr("x", 0)
    .attr("y", iconSize / 2 + 8)
    .text((d) => (d.item.value ?? "??") + " $");
  value.clone(true).attr("fill", "none").attr("stroke", "white").attr("stroke-width", 3);
  value.raise();

  return node;
}

function plotLinkD({ iconSize }: Config, d: ViewLink) {
  return arcPath(
    { x: d.source.x ?? NaN, y: d.source.y ?? NaN },
    nodeRadius(d.source.item.value, iconSize),
    { x: d.target.x ?? NaN, y: d.target.y ?? NaN },
    nodeRadius(d.target.item.value, iconSize),
  );
}
