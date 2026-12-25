import {
  buildMacroTargets,
  calculateTdee,
  createFoodEntry,
  getCalorieTarget,
  suggestMeals,
  summarizeEntriesByDate,
} from "../../packages/shared/src/index.js";

const profileForm = document.querySelector("#profile-form");
const foodForm = document.querySelector("#food-form");
const ingredientForm = document.querySelector("#ingredient-form");
const result = document.querySelector("#nutrition-result");
const foodList = document.querySelector("#food-list");
const mealList = document.querySelector("#meal-list");
const chart = document.querySelector("#calorie-chart");
const photoStatus = document.querySelector("#photo-status");

let entries = loadEntries();
let macroTargets = null;

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = formValues(profileForm);
  try {
    const profile = {
      age: Number(values.age),
      sex: values.sex,
      weightKg: Number(values.weightKg),
      heightCm: Number(values.heightCm),
      activityMinutes: Number(values.activityMinutes || 0),
      activityLevel: values.activityLevel,
    };
    const tdee = calculateTdee(profile);
    const calories = getCalorieTarget(tdee.tdee, values.goal);
    macroTargets = buildMacroTargets(calories, values.goal);
    result.innerHTML = `
      <div class="metric-grid">
        <div class="metric"><span>BMR</span><strong>${tdee.bmr}</strong><span>kcal</span></div>
        <div class="metric"><span>Estimated TDEE</span><strong>${tdee.tdee}</strong><span>kcal</span></div>
        <div class="metric"><span>Daily target</span><strong>${calories}</strong><span>kcal</span></div>
      </div>
      <p><strong>Macros:</strong> ${macroTargets.protein}g protein · ${macroTargets.carbs}g carbs · ${macroTargets.fat}g fat</p>
      ${values.bodyFat ? `<p class="muted">Body fat: ${values.bodyFat}%</p>` : ""}
    `;
  } catch (error) {
    result.textContent = error.message;
  }
});

foodForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = formValues(foodForm);
  try {
    const entry = createFoodEntry({ name: values.name, calories: values.calories });
    entries.push(entry);
    saveEntries();
    foodForm.reset();
    photoStatus.textContent = "";
    renderEntries();
  } catch (error) {
    photoStatus.textContent = error.message;
  }
});

foodForm.elements.photo.addEventListener("change", (event) => {
  photoStatus.textContent = event.target.files[0]
    ? "Photo selected. AI calorie analysis requires a connected image-analysis provider."
    : "";
});

ingredientForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = formValues(ingredientForm);
  const ingredients = values.ingredients.split(",").map((item) => item.trim()).filter(Boolean);
  renderMeals(suggestMeals({ ingredients, macros: macroTargets }));
});

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem("calogries.entries") ?? "[]");
  } catch {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem("calogries.entries", JSON.stringify(entries));
  renderChart();
}

function renderEntries() {
  const today = entries.filter((entry) => entry.date === localDateString());
  foodList.innerHTML = today.length
    ? today.map((entry) => `<div class="entry"><span>${escapeHtml(entry.name)}</span><strong>${entry.calories} kcal</strong></div>`).join("")
    : `<p class="muted">No food logged today.</p>`;
  renderChart();
}

function renderChart() {
  const summary = summarizeEntriesByDate(entries);
  const maximum = Math.max(2000, ...summary.map((day) => day.calories));
  chart.innerHTML = summary.map((day) => {
    const height = Math.round((day.calories / maximum) * 150);
    const label = new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" });
    return `<div class="bar-column" title="${day.calories} kcal"><strong>${day.calories}</strong><div class="bar" style="height:${height}px"></div><span>${label}</span></div>`;
  }).join("");
}

function renderMeals(meals) {
  mealList.innerHTML = meals.map((meal) => `
    <div class="meal">
      <h3>${escapeHtml(meal.name)}</h3>
      <p>${meal.calories} kcal · P ${meal.protein}g · C ${meal.carbs}g · F ${meal.fat}g</p>
      <p><strong>Ingredients:</strong> ${escapeHtml(meal.ingredients.join(", "))}</p>
      <p>${escapeHtml(meal.preparation)}</p>
    </div>
  `).join("");
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

renderEntries();
