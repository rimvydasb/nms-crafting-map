export type SearchAction = "RESET_SEARCH" | "TOGGLE_DIRECTION" | "SEARCH";
export type ActionHandler = (action: SearchAction, ...args: unknown[]) => void;
