const activityFactors = {
  sedentary: 1.2,
  light: 1.25,
  moderate: 1.3,
  high: 1.35,
};

const goalSettings = {
  lose: { calorieFactor: 0.85, ratios: { protein: 0.35, carbs: 0.35, fat: 0.3 } },
  maintain: { calorieFactor: 1, ratios: { protein: 0.3, carbs: 0.4, fat: 0.3 } },
  gain: { calorieFactor: 1.1, ratios: { protein: 0.25, carbs: 0.5, fat: 0.25 } },
};

const recipes = [
  {
    name: "Chicken and quinoa bowl",
    ingredients: ["chicken", "quinoa", "spinach", "tomato"],
    calories: 480,
    protein: 42,
    carbs: 48,
    fat: 12,
    preparation: "Grill the chicken, cook the quinoa, and serve with spinach and tomato.",
  },
  {
    name: "Tofu rice stir-fry",
    ingredients: ["tofu", "rice", "broccoli", "soy sauce"],
    calories: 430,
    protein: 24,
    carbs: 58,
    fat: 12,
    preparation: "Pan-fry tofu and broccoli, then toss with cooked rice and soy sauce.",
  },
  {
    name: "Greek yogurt berry bowl",
    ingredients: ["greek yogurt", "berries", "oats", "honey"],
    calories: 360,
    protein: 27,
    carbs: 48,
    fat: 7,
    preparation: "Top Greek yogurt with berries and oats, then drizzle with honey.",
  },
  {
    name: "Salmon and sweet potato",
    ingredients: ["salmon", "sweet potato", "broccoli", "olive oil"],
    calories: 520,
    protein: 36,
    carbs: 44,
    fat: 22,
    preparation: "Bake the salmon and sweet potato; roast broccoli with a little olive oil.",
  },
];

export function calculateTdee(profile) {
  const { age, sex, weightKg, heightCm, activityMinutes = 0, activityLevel = "sedentary" } = profile;
  if (![age, weightKg, heightCm, activityMinutes].every(Number.isFinite)
    || age <= 0 || weightKg <= 0 || heightCm <= 0 || activityMinutes < 0
    || !["female", "male"].includes(sex) || !(activityLevel in activityFactors)) {
    throw new RangeError("Enter a valid age, sex, height, weight, and activity duration.");
  }

  const sexAdjustment = sex === "male" ? 5 : -161;
  const bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age) + sexAdjustment;
  const exerciseCalories = 5 * weightKg * (activityMinutes / 60);
  const tdee = (bmr * activityFactors[activityLevel]) + exerciseCalories;

  return {
    bmr: Math.round(bmr),
    exerciseCalories: Math.round(exerciseCalories),
    tdee: Math.round(tdee),
  };
}

export function getCalorieTarget(tdee, goal = "maintain") {
  if (!Number.isFinite(tdee) || tdee <= 0 || !(goal in goalSettings)) {
    throw new RangeError("Enter a positive TDEE and a supported body goal.");
  }
  return Math.round(tdee * goalSettings[goal].calorieFactor);
}

export function buildMacroTargets(calories, goal = "maintain", customRatios) {
  if (!Number.isFinite(calories) || calories <= 0 || !(goal in goalSettings)) {
    throw new RangeError("Enter positive calories and a supported body goal.");
  }
  const ratios = customRatios ?? goalSettings[goal].ratios;
  const values = [ratios.protein, ratios.carbs, ratios.fat];
  if (!values.every(Number.isFinite) || values.some((value) => value < 0)
    || Math.abs(values.reduce((total, value) => total + value, 0) - 1) > 0.001) {
    throw new RangeError("Macro ratios must be non-negative and add up to 1.");
  }

  return {
    protein: Math.round((calories * ratios.protein) / 4),
    carbs: Math.round((calories * ratios.carbs) / 4),
    fat: Math.round((calories * ratios.fat) / 9),
  };
}

export function createFoodEntry({ name, calories, date = localDateString() }) {
  const normalizedName = name?.trim();
  const numericCalories = Number(calories);
  if (!normalizedName || !Number.isFinite(numericCalories) || numericCalories < 0) {
    throw new RangeError("Enter a food name and a non-negative calorie amount.");
  }
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    name: normalizedName,
    calories: Math.round(numericCalories),
    date,
  };
}

export function summarizeEntriesByDate(entries, days = 7, endDate = localDateString()) {
  if (!Number.isInteger(days) || days < 1) {
    throw new RangeError("The number of days must be a positive integer.");
  }
  const totals = new Map();
  for (const entry of entries) {
    totals.set(entry.date, (totals.get(entry.date) ?? 0) + entry.calories);
  }
  const end = new Date(`${endDate}T00:00:00`);
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(end);
    date.setDate(end.getDate() - (days - index - 1));
    const key = localDateString(date);
    return { date: key, calories: totals.get(key) ?? 0 };
  });
}

export function suggestMeals({ ingredients = [], macros } = {}) {
  const available = ingredients.map(normalizeIngredient).filter(Boolean);
  const perMealCalories = macros ? ((macros.protein * 4) + (macros.carbs * 4) + (macros.fat * 9)) / 3 : null;
  return recipes
    .map((recipe) => {
      const matches = recipe.ingredients.filter((ingredient) => available.includes(normalizeIngredient(ingredient)));
      const calorieFit = perMealCalories
        ? 1 / (1 + (Math.abs(recipe.calories - perMealCalories) / perMealCalories))
        : 0;
      return { ...recipe, matches, score: (matches.length * 2) + calorieFit };
    })
    .filter((recipe) => available.length === 0 || recipe.matches.length > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3)
    .map(({ score, ...recipe }) => recipe);
}

function normalizeIngredient(value) {
  return value.trim().toLocaleLowerCase();
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
