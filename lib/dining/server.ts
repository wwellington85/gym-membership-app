import snapshot from "./snapshot.json";
import type { Meal, RestaurantMenu } from "./menu";

// Replace this reader with the published CMS projection when its contract is ready.
export function loadRestaurantMenu(meal: Meal): RestaurantMenu {
  const data = snapshot[meal];
  if (data.meal !== meal) throw new Error("Dining snapshot meal mismatch");
  return { ...data, meal };
}
