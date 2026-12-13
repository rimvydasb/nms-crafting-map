import { SelectionMode } from "../../domain/selection";

export type MenuProps = {
  search: string;
  mode: SelectionMode;
  onSearch: (name: string) => void;
  onDirection: () => void;
  onReset: () => void;
};
