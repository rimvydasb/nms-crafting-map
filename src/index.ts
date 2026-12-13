import { Config } from "./model/config";
import { h, render } from "preact";
import { Menu } from "./UI/menu/menu";
import { ItemPanel } from "./UI/itemPanel";
import { Graph } from "./graph/graph";

const config: Config = {
  width: window.innerWidth,
  height: window.innerHeight,
  iconSize: 32,
  collisionRadius: 90,
  starsAnimation: { animate: true },
};

function container() {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
}

const menuEl = container();
const itemPanelEl = container();
const renderUI = () => {
  render(h(Menu, graph.menuProps), menuEl);
  render(h(ItemPanel, graph.itemPanelProps), itemPanelEl);
};
const graph = new Graph(renderUI, config);
renderUI();
