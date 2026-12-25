# Calogries Calories Tracker

A starter monorepo for a web and mobile calorie tracker. The web and React Native apps share the same calculation, food-log, and recipe-suggestion package.

## Apps and packages

```text
apps/
  mobile/       Expo / React Native app
  web/          Responsive browser app
packages/
  shared/       TDEE, calorie goals, macros, food logs, and meal suggestions
```

## Run locally

Requires Node.js, npm, and Python 3 for the dependency-free web server.

```sh
npm install
npm test
npm run web
```

Open <http://localhost:4173/apps/web/>. To start the Expo app, run `npm run mobile` and follow the Expo CLI instructions to open it on a device or emulator.

## Starter features

- Estimate TDEE with the Mifflin–St Jeor BMR formula, a selectable baseline activity level, and calories estimated from daily exercise duration. Users can instead enter their own TDEE.
- Save optional body-fat and skeletal-muscle-mass measurements alongside age, height, weight, and activity details.
- Set a lose, maintain, or gain goal and adjust the protein/carbohydrate/fat calorie split. The starter suggests a daily calorie target from TDEE and converts the macro split to grams.
- Add meals and ingredients with calories; select a food photo as the input to an AI-estimation adapter.
- Review a seven-day calorie bar chart and daily food log.
- Suggest recipe ideas from a small starter catalogue, optionally matching ingredients on hand and estimated meal macros. Suggestions include ingredients, preparation, and macro estimates.
- Provide a Health Connect adapter hook for daily calories burned.

The formula-based calorie and macro targets, photo analysis, recipe catalogue, and Health Connect connection are starter implementations, not medical advice or a substitute for a configured AI model/native integration. The web app persists its profile and food log in browser storage; mobile state is in memory for this starter.

## Integration points

Both apps read optional adapters from `globalThis`; add the adapter during app initialization. AI requests should go through a backend that protects credentials and handles user consent rather than embedding model API keys in either app.

```js
globalThis.caloriesAI = {
  estimateDailyCalories: async ({ profile, tdee, goal }) => {
    // Return a positive calorie target from your trusted AI service.
  },
  estimateMealPhoto: async (image) => {
    // `image` is a browser File on web and a local URI string on mobile.
    // Return { name: "Meal name", calories: 450 }.
  },
};

globalThis.healthConnect = {
  getBurnedCalories: async () => {
    // Return today's active calories from an Android Health Connect adapter.
  },
};
```

The Android Health Connect adapter still needs native permissions, user authorization, and a native bridge; the web app reports that it is an Android-only integration. AI photo estimation also needs a model/API adapter. Until configured, the apps clearly report that no estimate or sync was performed.

## Shared package

`packages/shared/src/index.js` exports the TDEE and macro calculators, food-entry validation, daily history aggregation, and recipe suggestions. These functions have focused tests using Node's built-in test runner (`npm test`).
