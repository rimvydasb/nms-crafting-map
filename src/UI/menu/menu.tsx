import { MenuProps } from "./menuProps";
import { RefreshSvg } from "./icons/refresh";
import { QuestionSVG } from "./icons/question";
import { useState } from "preact/compat";

export function Menu(props: MenuProps) {
  const [showInfo, setShowInfo] = useState(false);
  const isRecipe = props.mode === "recipe";
  const isUsage = props.mode === "usage";
  return (
    <nav>
      <div className="nav-left">
        <button id="refresh" title="Refresh view" onClick={() => props.onReset()}>
          <RefreshSvg />
        </button>
        <button id="help" title="Help" onClick={() => setShowInfo(!showInfo)} className={showInfo ? "active" : ""}>
          <QuestionSVG />
        </button>
      </div>
      <div className="nav-center panel">
        <input
          type="text"
          placeholder="Type to filter..."
          value={props.search}
          onInput={(e) => props.onSearch(e.currentTarget.value)}
        />

        <div className="type-radio">
          <label>Type</label>
          <span className={isRecipe ? "checked" : ""} onClick={() => props.onDirection()}>
            Recipe
          </span>
          <span className={isUsage ? "checked" : ""} onClick={() => props.onDirection()}>
            Usage
          </span>
        </div>
      </div>
      <div id="help-info" className={showInfo ? "nav-center panel" : "nav-center panel hidden"}>
        <p>Drag empty space to move around</p>
        <p>Scroll or pinch to zoom in/out</p>
        <p>Click or tap an element to see its recipes or usages</p>
        <p>Drag an element or tick "Pin Element" to lock it</p>
        <p>Untick "Pin Element" to make it float again</p>
      </div>
    </nav>
  );
}
