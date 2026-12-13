import { Config } from "./model/config";
import { h, render } from "preact";
import { Menu } from "./UI/menu/menu";
import { Graph } from "./graph/graph";

const config: Config = {
  width: window.innerWidth,
  height: window.innerHeight,
  iconSize: 32,
  collisionRadius: 90,
  starsAnimation: { animate: true },
};

const renderMenu = () => render(h(Menu, graph.menuProps), document.body);
const graph = new Graph(renderMenu, config);
renderMenu();
