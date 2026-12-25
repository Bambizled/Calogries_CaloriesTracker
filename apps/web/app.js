import {
  buildMacroTargets,
  calculateTdee,
  createFoodEntry,
  getCalorieTarget,
  suggestMeals,
  summarizeEntriesByDate,
} from "../../packages/shared/src/index.js";

const profileKey = "calogries-profile";
const entriesKey = "calogries-food-entries";
const profileForm = document.querySelector("#profile-form");
const foodForm = document.querySelector("#food-form");
const profileResult = document.querySelector("#profile-result");
let profile = readStorage(profileKey, null);
let entries = readStorage(entriesKey, []);
let dailyBurned = null;
let calculated = null;

document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(undefined, {
  weekday: "long", month: "long", day: "numeric",
}).format(new Date());
restoreProfile();
render();
renderSuggestions([]);

profileForm.addEventListener("change", (event) => {
  if (event.target.name === "goal") {
    const ratios = {
      lose: [35, 35, 30],
      maintain: [30, 40, 30],
      gain: [25, 50, 25],
    }[event.target.value];
    ["proteinRatio", "carbRatio", "fatRatio"].forEach((name, index) => {
      profileForm.elements[name].value = ratios[index];
    });
  }
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(profileForm));
  const nextProfile = {
    age: values.age === "" ? NaN : Number(values.age),
    sex: values.sex,
    weightKg: values.weightKg === "" ? NaN : Number(values.weightKg),
    heightCm: values.heightCm === "" ? NaN : Number(values.heightCm),
    activityMinutes: Number(values.activityMinutes || 0),
    activityLevel: values.activityLevel,
    bodyFat: values.bodyFat === "" ? null : Number(values.bodyFat),
    smm: values.smm === "" ? null : Number(values.smm),
    manualTdee: values.manualTdee === "" ? null : Number(values.manualTdee),
    goal: values.goal,
    ratios: {
      protein: Number(values.proteinRatio) / 100,
      carbs: Number(values.carbRatio) / 100,
      fat: Number(values.fatRatio) / 100,
    },
  };
  try {
    calculated = nextProfile.manualTdee ? null : calculateTdee(nextProfile);
    const tdee = nextProfile.manualTdee || calculated.tdee;
    nextProfile.tdee = tdee;
    const baseTarget = getCalorieTarget(tdee, nextProfile.goal);
    const ai = globalThis.caloriesAI;
    const target = ai?.estimateDailyCalories
      ? await ai.estimateDailyCalories({ profile: nextProfile, tdee, goal: nextProfile.goal })
      : baseTarget;
    nextProfile.target = Number(target);
    nextProfile.macros = buildMacroTargets(nextProfile.target, nextProfile.goal, nextProfile.ratios);
    if (!Number.isFinite(nextProfile.target) || nextProfile.target <= 0) {
      throw new RangeError("The calorie target service returned an invalid value.");
    }
    profile = nextProfile;
    writeStorage(profileKey, profile);
    profileResult.textContent = `${ai?.estimateDailyCalories ? "AI-assisted target" : "Starter target"} saved. `
      + `TDEE ${tdee.toLocaleString()} kcal${calculated ? ` · BMR ${calculated.bmr.toLocaleString()} kcal` : " · using your entered TDEE"} · `
      + `Daily goal ${nextProfile.target.toLocaleString()} kcal · `
      + `Protein ${nextProfile.macros.protein}g · Carbs ${nextProfile.macros.carbs}g · Fat ${nextProfile.macros.fat}g. `
      + "Adjust your goal or macro split any time.";
    render();
  } catch (error) {
    profileResult.textContent = error.message;
  }
});

foodForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(foodForm));
  try {
    entries.push(createFoodEntry({ name: values.name, calories: values.calories }));
    writeStorage(entriesKey, entries);
    foodForm.reset();
    render();
  } catch (error) {
    document.querySelector("#photo-status").textContent = error.message;
  }
});

document.querySelector("#meal-photo").addEventListener("change", async (event) => {
  const image = event.target.files?.[0];
  if (!image) return;
  const status = document.querySelector("#photo-status");
  try {
    if (!globalThis.caloriesAI?.estimateMealPhoto) {
      throw new Error("Photo selected. Connect an AI photo-estimation service to analyze it.");
    }
    status.textContent = "Estimating meal…";
    const estimate = await globalThis.caloriesAI.estimateMealPhoto(image);
    entries.push(createFoodEntry(estimate));
    writeStorage(entriesKey, entries);
    status.textContent = `Added ${estimate.name} (${Math.round(estimate.calories)} kcal).`;
    render();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    event.target.value = "";
  }
});

document.querySelector("#health-connect").addEventListener("click", async () => {
  const status = document.querySelector("#health-status");
  try {
    if (!globalThis.healthConnect?.getBurnedCalories) {
      throw new Error("Health Connect sync is available in the Android app after its native adapter is configured.");
    }
    dailyBurned = Number(await globalThis.healthConnect.getBurnedCalories());
    if (!Number.isFinite(dailyBurned) || dailyBurned < 0) throw new Error("Health Connect returned an invalid value.");
    status.textContent = "Synced just now.";
    render();
  } catch (error) {
    status.textContent = error.message;
  }
});

document.querySelector("#suggestion-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const ingredients = new FormData(event.currentTarget).get("ingredients")
    .split(",").map((ingredient) => ingredient.trim()).filter(Boolean);
  renderSuggestions(ingredients);
});

function render() {
  const today = summarizeEntriesByDate(entries, 1)[0];
  document.querySelector("#today-total").textContent = today.calories.toLocaleString();
  document.querySelector("#burned-total").textContent = dailyBurned === null ? "—" : dailyBurned.toLocaleString();
  document.querySelector("#tdee-total").textContent = profile?.tdee?.toLocaleString() ?? "—";
  document.querySelector("#target-label").textContent = profile
    ? `${today.calories.toLocaleString()} of ${profile.target.toLocaleString()} kcal target`
    : "Set a profile to get a daily target";
  document.querySelector("#calorie-progress").style.width = profile
    ? `${Math.min((today.calories / profile.target) * 100, 100)}%`
    : "0%";
  document.querySelector("#body-metrics").textContent = profile
    ? [
      profile.bodyFat === null ? null : `${profile.bodyFat}% body fat`,
      profile.smm === null ? null : `${profile.smm} kg muscle`,
      `${profile.activityMinutes} min exercise/day`,
    ].filter(Boolean).join(" · ")
    : "Add your body metrics below";
  document.querySelector("#food-list").innerHTML = entries
    .filter((entry) => entry.date === today.date)
    .slice().reverse().map((entry) => (
      `<li><span>${escapeHtml(entry.name)}</span><span>${entry.calories.toLocaleString()} kcal</span></li>`
    )).join("");
  renderChart();
}

function renderChart() {
  const days = summarizeEntriesByDate(entries, 7);
  const max = Math.max(1, ...days.map((day) => day.calories));
  document.querySelector("#history-chart").innerHTML = days.map((day) => {
    const height = day.calories ? Math.max(6, (day.calories / max) * 68) : 3;
    const isToday = day.date === days.at(-1).date;
    return `<div class="chart-column ${isToday ? "today-column" : ""}">
      <span>${day.calories ? day.calories.toLocaleString() : "—"}</span>
      <div class="chart-bar" style="height:${height}px"></div>
      <small>${new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(`${day.date}T12:00:00`))}</small>
    </div>`;
  }).join("");
}

function renderSuggestions(ingredients) {
  const suggestions = suggestMeals({ ingredients, macros: profile?.macros });
  document.querySelector("#suggestions").innerHTML = suggestions.length
    ? suggestions.map((meal) => `<article class="recipe-card">
        <h3>${escapeHtml(meal.name)}</h3>
        <p class="recipe-stats">${meal.calories} kcal · P ${meal.protein}g · C ${meal.carbs}g · F ${meal.fat}g</p>
        <p>${escapeHtml(meal.preparation)}</p>
        <p>Ingredients: ${meal.ingredients.map(escapeHtml).join(", ")}</p>
      </article>`).join("")
    : `<p class="small">No starter recipes match those ingredients yet. Try another ingredient.</p>`;
}

function restoreProfile() {
  if (!profile) return;
  for (const [name, value] of Object.entries({
    ...profile,
    proteinRatio: Math.round(profile.ratios?.protein * 100),
    carbRatio: Math.round(profile.ratios?.carbs * 100),
    fatRatio: Math.round(profile.ratios?.fat * 100),
  })) {
    if (profileForm.elements[name] && value !== null && value !== undefined) {
      profileForm.elements[name].value = value;
    }
  }
}

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    profileResult.textContent = "Your browser storage is unavailable. Changes will not persist after closing this page.";
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}
