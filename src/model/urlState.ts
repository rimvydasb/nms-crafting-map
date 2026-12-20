import { ALL_ITEM_TYPES, SelectionMode, SelectionQuery } from "../domain/selection";
import { isItemType, ITEM_TYPE_IDS, ItemId } from "../domain/types";
import { ITEM_ID_PATTERN } from "../domain/ids";

export type PinPosition = { readonly x: number; readonly y: number };

/** The part of the view that is kept in the page URL, so a reload or a shared link shows the same map. */
export type UrlState = {
  readonly query: SelectionQuery;
  /** Pinned elements and where they are pinned, in map coordinates. */
  readonly pins: ReadonlyMap<ItemId, PinPosition>;
};

/**
 * Query string format, every parameter optional:
 *   q=<search>  mode=usage  types=resource,product  pin=<item id>:<x>:<y> (repeated)
 * No `types` means all types; an empty `types=` means none. Defaults are left out, so the plain map has a plain URL.
 */
export function encodeUrlState({ query, pins }: UrlState): string {
  const params = new URLSearchParams();
  if (query.search) {
    params.set("q", query.search);
  }
  if (query.mode !== "recipe") {
    params.set("mode", query.mode);
  }
  if (ITEM_TYPE_IDS.some((t) => !query.types.has(t))) {
    params.set("types", ITEM_TYPE_IDS.filter((t) => query.types.has(t)).join(","));
  }
  [...pins]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .forEach(([id, { x, y }]) => params.append("pin", `${id}:${Math.round(x)}:${Math.round(y)}`));
  const text = params.toString().replace(/%2C/g, ",").replace(/%3A/g, ":");
  return text ? `?${text}` : "";
}

/** Reads the state from a query string. Values that make no sense are ignored. */
export function decodeUrlState(search: string): UrlState {
  const params = new URLSearchParams(search);
  const mode: SelectionMode = params.get("mode") === "usage" ? "usage" : "recipe";
  const typesParam = params.get("types");
  const types = typesParam === null ? ALL_ITEM_TYPES : new Set(typesParam.split(",").filter(isItemType));

  const pins = new Map<ItemId, PinPosition>();
  params.getAll("pin").forEach((value) => {
    const [id, x, y] = value.split(":");
    const pos = { x: Number(x), y: Number(y) };
    if (ITEM_ID_PATTERN.test(id) && x && y && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      pins.set(id, pos);
    }
  });

  return { query: { search: params.get("q") ?? "", mode, types }, pins };
}
