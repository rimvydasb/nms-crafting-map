/**
 * Readable labels for Item.itemSpecialKind, the game's Category. Substances carry their class,
 * technologies carry what they install into.
 */
export const ITEM_SPECIAL_KINDS: Record<string, string> = {
  // Substances
  Earth: "Earth substance",
  Stellar: "Stellar substance",
  Flora: "Flora substance",
  Metal: "Metal",
  Exotic: "Exotic substance",
  Special: "Special substance",
  Catalyst: "Catalyst",
  Fuel: "Fuel",
  // Technologies
  Weapon: "Multi-tool technology",
  Suit: "Exosuit technology",
  Ship: "Starship technology",
  AllShipsExceptAlien: "Starship technology (not living ships)",
  AlienShip: "Living ship technology",
  RobotShip: "Sentinel interceptor technology",
  Exocraft: "Exocraft technology",
  AllVehicles: "Exocraft technology (all vehicles)",
  Mech: "Minotaur technology",
  Freighter: "Freighter technology",
  Maintenance: "Maintenance object",
};

/** The label to show for an item's special kind, or null when it has none. Unknown kinds are split at capitals. */
export function itemSpecialKindLabel(kind: string): string | null {
  if (!kind) {
    return null;
  }
  return ITEM_SPECIAL_KINDS[kind] ?? kind.replace(/([a-z])([A-Z])/g, "$1 $2");
}
