import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMacroTargets,
  calculateTdee,
  createFoodEntry,
  getCalorieTarget,
  suggestMeals,
  summarizeEntriesByDate,
} from "../src/index.js";

test("TDEE includes daily exercise duration and rejects invalid profiles", () => {
  const base = calculateTdee({
    age: 30, sex: "female", weightKg: 65, heightCm: 168, activityLevel: "sedentary",
  });
  const withExercise = calculateTdee({
    age: 30, sex: "female", weightKg: 65, heightCm: 168,
    activityLevel: "sedentary", activityMinutes: 30,
  });
  assert.equal(withExercise.exerciseCalories, 163);
  assert.ok(withExercise.tdee > base.tdee);
  assert.throws(() => calculateTdee({ age: -1, sex: "female", weightKg: 65, heightCm: 168 }));
});

test("body goals determine calorie and editable macro targets", () => {
  assert.equal(getCalorieTarget(2000, "lose"), 1700);
  assert.deepEqual(buildMacroTargets(2000, "maintain"), { protein: 150, carbs: 200, fat: 67 });
  assert.deepEqual(buildMacroTargets(2000, "maintain", {
    protein: 0.4, carbs: 0.3, fat: 0.3,
  }), { protein: 200, carbs: 150, fat: 67 });
  assert.throws(() => buildMacroTargets(2000, "maintain", {
    protein: 0.5, carbs: 0.5, fat: 0.5,
  }));
});

test("food entries are validated and daily history includes empty days", () => {
  assert.throws(() => createFoodEntry({ name: "", calories: 10 }));
  assert.deepEqual(
    summarizeEntriesByDate([
      { date: "2026-12-24", calories: 350 },
      { date: "2026-12-24", calories: 100 },
    ], 3, "2026-12-25"),
    [
      { date: "2026-12-23", calories: 0 },
      { date: "2026-12-24", calories: 450 },
      { date: "2026-12-25", calories: 0 },
    ],
  );
});

test("meal recommendations match user ingredients and include recipes", () => {
  const suggestions = suggestMeals({ ingredients: ["BROCCOLI", "salmon"] });
  assert.equal(suggestions.length, 2);
  assert.equal(suggestions[0].name, "Salmon and sweet potato");
  assert.ok(suggestions[0].preparation.length > 0);
});
