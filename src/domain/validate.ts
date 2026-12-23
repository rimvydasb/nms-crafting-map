import { validateAcquisition } from "./acquisition.ts";
import { ITEM_ID_PATTERN, recipeId } from "./ids.ts";
import { validateCommunityUsage, validateGameUsages } from "./usage.ts";
import { GameDataSource, Ingredient, isItemType, ITEM_TYPE_IDS, RECIPE_TYPES } from "./types.ts";

export type ValidationIssue = {
  /** Where the problem is, e.g. "recipes[12].inputs[1].item". */
  readonly path: string;
  readonly message: string;
};

function isPositiveInteger(n: unknown): boolean {
  return typeof n === "number" && Number.isInteger(n) && n > 0;
}

/**
 * Checks the data for mistakes that would break the map or the route search.
 * Returns an empty list when the data is valid.
 */
export function validateGameData(data: GameDataSource): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  const itemIds = new Set<string>();
  const itemNames = new Map<string, string>();
  data.items.forEach((item, i) => {
    const path = `items[${i}]`;
    if (typeof item.id !== "string" || !ITEM_ID_PATTERN.test(item.id)) {
      add(`${path}.id`, `invalid item id "${item.id}" (use lower_snake_case)`);
    }
    if (itemIds.has(item.id)) {
      add(`${path}.id`, `duplicate item id "${item.id}"`);
    }
    itemIds.add(item.id);

    if (typeof item.name !== "string" || !item.name.trim()) {
      add(`${path}.name`, "item name is empty");
    } else {
      const key = item.name.trim().toLowerCase();
      const other = itemNames.get(key);
      if (other) {
        add(`${path}.name`, `item name "${item.name}" is also used by "${other}"`);
      }
      itemNames.set(key, item.id);
    }
    if (!isItemType(item.type)) {
      add(`${path}.type`, `unknown item type ${JSON.stringify(item.type)} (use one of ${ITEM_TYPE_IDS.join(", ")})`);
    }
    if (typeof item.image !== "string" || !item.image) {
      add(`${path}.image`, "item image is empty");
    }
    if (item.value !== null && !(typeof item.value === "number" && Number.isFinite(item.value) && item.value >= 0)) {
      add(`${path}.value`, `value must be a number >= 0 or null, got ${JSON.stringify(item.value)}`);
    }
    issues.push(...validateGameUsages(`${path}.usedFor`, item.usedFor));
  });

  const checkIngredient = (path: string, ingredient: Ingredient | undefined) => {
    if (!ingredient || typeof ingredient !== "object") {
      add(path, "ingredient is missing");
      return;
    }
    if (!itemIds.has(ingredient.item)) {
      add(`${path}.item`, `unknown item "${ingredient.item}"`);
    }
    if (!isPositiveInteger(ingredient.quantity)) {
      add(`${path}.quantity`, `quantity must be a positive integer, got ${JSON.stringify(ingredient.quantity)}`);
    }
  };

  const recipeIds = new Map<string, number>();
  data.recipes.forEach((recipe, r) => {
    const path = `recipes[${r}]`;
    if (!RECIPE_TYPES.includes(recipe.type)) {
      add(`${path}.type`, `unknown recipe type "${recipe.type}"`);
    }
    if (!Array.isArray(recipe.inputs) || recipe.inputs.length === 0) {
      add(`${path}.inputs`, "recipe has no inputs");
    } else {
      const seen = new Set<string>();
      recipe.inputs.forEach((input, i) => {
        checkIngredient(`${path}.inputs[${i}]`, input);
        if (input && seen.has(input.item)) {
          add(`${path}.inputs[${i}].item`, `item "${input.item}" is listed twice in one recipe`);
        }
        seen.add(input?.item);
      });
    }
    checkIngredient(`${path}.output`, recipe.output);

    if (Array.isArray(recipe.inputs) && recipe.output) {
      const id = recipeId(recipe);
      const first = recipeIds.get(id);
      if (first !== undefined) {
        add(path, `duplicate of recipes[${first}] (${id})`);
      } else {
        recipeIds.set(id, r);
      }
    }
  });

  if (data.acquisition !== undefined) {
    issues.push(...validateAcquisition(data.acquisition, itemIds));
  }
  if (data.usage !== undefined) {
    issues.push(...validateCommunityUsage(data.usage, itemIds));
  }

  return issues;
}

export function formatIssues(issues: readonly ValidationIssue[]): string {
  return issues.map((i) => `  ${i.path}: ${i.message}`).join("\n");
}
