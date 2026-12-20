import { Acquisition, LOCATIONS, METHODS, SYSTEMS, WORLDS } from "../domain/acquisition";
import { itemSpecialKindLabel } from "../domain/itemKind";
import { Item, RecipeType } from "../domain/types";
import { COMMUNITY_USAGES, CommunityUsageEntry, GAME_USAGES } from "../domain/usage";

export type ItemPanelProps = {
  /** The selected element; the panel is hidden when null. */
  item: Item | null;
  /** Where and how the element is found or collected, when known. */
  acquisition: Acquisition | undefined;
  /** The kinds of recipe that produce the element. */
  madeBy: readonly RecipeType[];
  /** What players use the element for, besides the game usages in item.usedFor. */
  communityUsage: CommunityUsageEntry | undefined;
  pinned: boolean;
  onPin: (pinned: boolean) => void;
};

const MADE_BY: Record<RecipeType, readonly [string, string]> = {
  refining: ["Refined", "Made in a Refiner, see the map"],
  crafting: ["Crafted", "Crafted from other items, see the map"],
};

/** Top-right panel with the selected element: icon, name, unit value, where to find it and the pin switch. */
export function ItemPanel({ item, acquisition, madeBy, communityUsage, pinned, onPin }: ItemPanelProps) {
  if (!item) {
    return null;
  }
  return (
    <aside id="item-panel" className="panel">
      <div className="item-header">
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
      </div>
      <Kind item={item} />
      <Sources acquisition={acquisition} madeBy={madeBy} />
      <Usages item={item} communityUsage={communityUsage} />
    </aside>
  );
}

function Kind({ item }: { item: Item }) {
  const kind = itemSpecialKindLabel(item.itemSpecialKind);
  if (!kind) {
    return null;
  }
  return (
    <section className="item-kind" aria-label="Item kind">
      <dl>
        <dt>Item Kind</dt>
        <dd title={item.typeLabel || undefined}>{kind}</dd>
      </dl>
    </section>
  );
}

function Sources({ acquisition, madeBy }: Pick<ItemPanelProps, "acquisition" | "madeBy">) {
  const methods = [
    ...(acquisition?.methods ?? []).map((m) => ({ key: m, label: METHODS[m][0], hint: METHODS[m][1] })),
    ...madeBy.map((t) => ({ key: t, label: MADE_BY[t][0], hint: MADE_BY[t][1] })),
  ];
  if (!methods.length && !acquisition) {
    return null;
  }
  return (
    <section className="item-sources" aria-label="Where to get it">
      <h3>Where to get it</h3>
      {methods.length > 0 && (
        <ul className="source-methods">
          {methods.map((m) => (
            <li key={m.key} className={`chip method-${m.key}`} title={m.hint}>
              {m.label}
            </li>
          ))}
        </ul>
      )}
      {acquisition && (
        <dl>
          {acquisition.systems && (
            <>
              <dt>Systems</dt>
              <dd>
                {acquisition.systems.map((s) => (
                  <span key={s} className="system">
                    <i className={`star star-${s}`} aria-hidden="true" />
                    {SYSTEMS[s]}
                  </span>
                ))}
              </dd>
            </>
          )}
          {acquisition.worlds && (
            <>
              <dt>Worlds</dt>
              <dd>{acquisition.worlds.map((w) => WORLDS[w]).join(", ")}</dd>
            </>
          )}
          {acquisition.locations && (
            <>
              <dt>Where</dt>
              <dd>{acquisition.locations.map((l) => LOCATIONS[l]).join(", ")}</dd>
            </>
          )}
        </dl>
      )}
      {acquisition?.note && <p className="source-note">{acquisition.note}</p>}
      {acquisition?.unverified && (
        <p className="source-unverified" title="The game's own text does not confirm all of this entry">
          Not confirmed by the game files
        </p>
      )}
    </section>
  );
}

function Usages({ item, communityUsage }: { item: Item; communityUsage: CommunityUsageEntry | undefined }) {
  const chips = [
    ...item.usedFor.map((u) => ({ key: u, label: GAME_USAGES[u][0], hint: GAME_USAGES[u][1], community: false })),
    ...(communityUsage?.uses ?? []).map((u) => ({
      key: u,
      label: COMMUNITY_USAGES[u][0],
      hint: `${COMMUNITY_USAGES[u][1]} (player knowledge, not from the game files)`,
      community: true,
    })),
  ];
  if (!chips.length) {
    return null;
  }
  return (
    <section className="item-usages" aria-label="What it is for">
      <h3>What it's for</h3>
      <ul className="source-methods">
        {chips.map((c) => (
          <li key={c.key} className={c.community ? "chip chip-community" : "chip"} title={c.hint}>
            {c.label}
          </li>
        ))}
      </ul>
      {communityUsage?.note && <p className="source-note">{communityUsage.note}</p>}
    </section>
  );
}
