import { Item } from "../domain/types";

export type ItemPanelProps = {
  /** The selected element; the panel is hidden when null. */
  item: Item | null;
  pinned: boolean;
  onPin: (pinned: boolean) => void;
};

/** Top-right panel with the selected element: icon, name, unit value and the pin switch. */
export function ItemPanel({ item, pinned, onPin }: ItemPanelProps) {
  if (!item) {
    return null;
  }
  return (
    <aside id="item-panel" className="panel">
      <img src={`assets/${item.image}`} alt="" />
      <div className="item-info">
        <h2>{item.name}</h2>
        <span className="item-value" title="Market value of one unit">
          {item.value == null ? "?? $" : `${item.value.toLocaleString("en-US")} $`}
        </span>
        <label className="item-pin">
          <input type="checkbox" checked={pinned} onChange={(e) => onPin(e.currentTarget.checked)} />
          Pin Element
        </label>
      </div>
    </aside>
  );
}
