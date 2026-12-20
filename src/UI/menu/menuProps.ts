import { SelectionMode } from "../../domain/selection";
import { ItemType } from "../../domain/types";

export type MenuProps = {
  search: string;
  mode: SelectionMode;
  /** Item types shown on the map. */
  types: ReadonlySet<ItemType>;
  onSearch: (name: string) => void;
  onDirection: () => void;
  onReset: () => void;
  onToggleType: (type: ItemType) => void;
  /** Shows every item type again. */
  onResetTypes: () => void;
};
