# Calogries Calories Tracker

Calogries is a calorie and nutrition tracking application for web and mobile. It combines body metrics, activity estimates, food logging, and meal recommendations in one workspace.

## Core features

1. **TDEE calculator** - calculate basal metabolic rate and TDEE from age, sex, height, weight, activity level, and daily exercise duration.
2. **Custom body metrics** - allow users to enter or update TDEE, body fat percentage, skeletal muscle mass, and other body measurements.
3. **Daily calorie target** - use an AI model to estimate the calories needed per day from body metrics, body goal, and activity; the current starter uses a deterministic calculation and exposes a boundary for the AI provider.
4. **Editable macros** - calculate protein, carbohydrate, and fat targets for a selected body goal, with editable macro ratios.
5. **Food tracking** - add ingredients or foods manually and attach a photo for an AI calorie estimate.
6. **Daily history** - log calorie intake by date and visualize a seven-day calorie chart.
7. **Activity connection** - connect to Health Connect on Android to import active and resting calories burned; this is a production integration, not enabled by the demo starter.
8. **Recipe recommendations** - suggest meals that fit the calculated macros and include ingredients and preparation steps.
9. **Ingredient recommendations** - suggest meals using ingredients supplied by the user.

## Included starter applications

- `apps/web` - a dependency-free browser prototype. Run `npm run web`, then open `http://localhost:4173`.
- `apps/mobile` - an Expo/React Native starter package for Android and iOS.
- `packages/shared` - shared TDEE, macro, food-entry, history, and meal-suggestion logic.

## Mobile setup

```bash
npm install
npm run mobile
```

The mobile package is ready to be connected to a supported Expo environment. Android Health Connect support requires the Health Connect SDK, a compatible Android build, declaration of required permissions, and user consent. The web prototype should not request Health Connect permissions.

## AI integration

AI capabilities should be implemented behind a server-side API rather than by embedding provider credentials in the app. Suggested boundaries:

- Estimate calories and macros from body metrics and activity.
- Analyze a food photo and return estimated calories and macro values with confidence.
- Generate recipes from selected macros or available ingredients.
- Record every estimate as an approximate value and let the user correct it.

## Development

```bash
npm test
npm run web
npm run mobile
```
