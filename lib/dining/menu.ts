export const meals = ["breakfast", "lunch", "dinner"] as const;
export type Meal = (typeof meals)[number];
export const mealName = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};
export function restaurantMeal(value: unknown): Meal {
  return meals.includes(value as Meal) ? (value as Meal) : "breakfast";
}
export type MenuItem = {
  name: string;
  description: string;
  prices: { amount: string; label: string }[];
  available: boolean;
  vegetarian: boolean;
  note: string;
};
export type MenuSection = {
  id: string;
  title: string;
  items: MenuItem[];
  note: string;
};
export type RestaurantMenu = {
  meal: Meal;
  sections: MenuSection[];
  allergyNote: string;
  priceNote: string;
};
