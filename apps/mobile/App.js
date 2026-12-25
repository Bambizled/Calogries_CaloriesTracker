import React, { useState } from "react";
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  buildMacroTargets,
  calculateTdee,
  createFoodEntry,
  getCalorieTarget,
  suggestMeals,
  summarizeEntriesByDate,
} from "../../packages/shared/src/index.js";

const goalRatios = {
  lose: { protein: 35, carbs: 35, fat: 30 },
  maintain: { protein: 30, carbs: 40, fat: 30 },
  gain: { protein: 25, carbs: 50, fat: 25 },
};

export default function App() {
  const [values, setValues] = useState({
    age: "", sex: "female", weightKg: "", heightCm: "", activityMinutes: "0",
    activityLevel: "sedentary", bodyFat: "", smm: "", manualTdee: "",
  });
  const [goal, setGoal] = useState("maintain");
  const [ratios, setRatios] = useState(goalRatios.maintain);
  const [target, setTarget] = useState(null);
  const [macros, setMacros] = useState(null);
  const [entries, setEntries] = useState([]);
  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [burned, setBurned] = useState(null);
  const [integrationStatus, setIntegrationStatus] = useState("");

  const today = summarizeEntriesByDate(entries, 1)[0];
  const history = summarizeEntriesByDate(entries, 7);
  const recipes = suggestMeals({
    ingredients: ingredients.split(",").map((value) => value.trim()).filter(Boolean),
    macros,
  });
  const maxHistory = Math.max(1, ...history.map((day) => day.calories));

  function update(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function calculateTargets() {
    try {
      const result = values.manualTdee ? null : calculateTdee({
        ...values,
        age: Number(values.age),
        weightKg: Number(values.weightKg),
        heightCm: Number(values.heightCm),
        activityMinutes: Number(values.activityMinutes || 0),
      });
      const tdee = Number(values.manualTdee) || result.tdee;
      const calorieTarget = getCalorieTarget(tdee, goal);
      const macroTargets = buildMacroTargets(calorieTarget, goal, {
        protein: ratios.protein / 100,
        carbs: ratios.carbs / 100,
        fat: ratios.fat / 100,
      });
      setTarget({ tdee, calories: calorieTarget, bmr: result?.bmr });
      setMacros(macroTargets);
      setIntegrationStatus(
        `TDEE ${tdee.toLocaleString()} kcal · daily goal ${calorieTarget.toLocaleString()} kcal${result ? ` · BMR ${result.bmr.toLocaleString()} kcal` : ""}`,
      );
    } catch (error) {
      Alert.alert("Check your details", error.message);
    }
  }

  function saveMeal(name = foodName, calories = foodCalories) {
    try {
      setEntries((current) => [...current, createFoodEntry({ name, calories })]);
      setFoodName("");
      setFoodCalories("");
      setIntegrationStatus("Meal added to today's log.");
    } catch (error) {
      Alert.alert("Check your meal", error.message);
    }
  }

  async function estimatePhoto() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setIntegrationStatus("Photo access was not granted.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;
      const estimatePhoto = globalThis.caloriesAI?.estimateMealPhoto;
      if (!estimatePhoto) {
        setIntegrationStatus("Photo selected. Connect an AI photo-estimation service to analyze it.");
        return;
      }
      setIntegrationStatus("Estimating meal…");
      const estimate = await estimatePhoto(result.assets[0].uri);
      saveMeal(estimate.name, estimate.calories);
    } catch (error) {
      setIntegrationStatus(error.message);
    }
  }

  async function syncHealthConnect() {
    try {
      const getCalories = globalThis.healthConnect?.getBurnedCalories;
      if (!getCalories) {
        setIntegrationStatus("Health Connect needs the Android native adapter and user permission.");
        return;
      }
      const calories = Number(await getCalories());
      if (!Number.isFinite(calories) || calories < 0) throw new Error("Health Connect returned an invalid value.");
      setBurned(calories);
      setIntegrationStatus("Health Connect synced.");
    } catch (error) {
      setIntegrationStatus(error.message);
    }
  }

  function chooseGoal(value) {
    setGoal(value);
    setRatios(goalRatios[value]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.brand}>◉ calogries</Text>
        <Text style={styles.eyebrow}>YOUR DAILY NUTRITION COMPANION</Text>
        <Text style={styles.title}>A little better, every day.</Text>

        <View style={styles.summary}>
          <Text style={styles.label}>TODAY'S INTAKE</Text>
          <Text style={styles.total}>{today.calories.toLocaleString()} <Text style={styles.unit}>kcal</Text></Text>
          <Text style={styles.muted}>Target: {target ? `${target.calories.toLocaleString()} kcal` : "set your body goals below"}</Text>
          <View style={styles.progress}><View style={[styles.progressFill, { width: `${target ? Math.min(today.calories / target.calories, 1) * 100 : 0}%` }]} /></View>
          <Text style={styles.muted}>Burned: {burned === null ? "not connected" : `${burned.toLocaleString()} kcal`}</Text>
        </View>

        <Card eyebrow="YOUR STARTING POINT" title="Body & goals">
          <View style={styles.twoColumns}>
            <Field label="Age" value={values.age} onChangeText={(value) => update("age", value)} keyboardType="numeric" />
            <Choice label="Sex for BMR" options={[["female", "Female"], ["male", "Male"]]} value={values.sex} onSelect={(value) => update("sex", value)} />
            <Field label="Weight (kg)" value={values.weightKg} onChangeText={(value) => update("weightKg", value)} keyboardType="decimal-pad" />
            <Field label="Height (cm)" value={values.heightCm} onChangeText={(value) => update("heightCm", value)} keyboardType="decimal-pad" />
            <Field label="Exercise (min/day)" value={values.activityMinutes} onChangeText={(value) => update("activityMinutes", value)} keyboardType="numeric" />
            <Choice label="Activity" options={[["sedentary", "Low"], ["light", "Light"], ["moderate", "Moderate"], ["high", "High"]]} value={values.activityLevel} onSelect={(value) => update("activityLevel", value)} />
            <Field label="Body fat (%)" value={values.bodyFat} onChangeText={(value) => update("bodyFat", value)} keyboardType="decimal-pad" />
            <Field label="Muscle mass (kg)" value={values.smm} onChangeText={(value) => update("smm", value)} keyboardType="decimal-pad" />
            <Field label="Your TDEE (optional)" value={values.manualTdee} onChangeText={(value) => update("manualTdee", value)} keyboardType="numeric" />
          </View>
          <Text style={styles.label}>BODY GOAL</Text>
          <Choice options={[["lose", "Lose"], ["maintain", "Maintain"], ["gain", "Build"]]} value={goal} onSelect={chooseGoal} />
          <Text style={styles.label}>MACRO SPLIT · EDITABLE %</Text>
          <View style={styles.ratioRow}>
            {["protein", "carbs", "fat"].map((name) => (
              <Field key={name} label={name} value={String(ratios[name])} onChangeText={(value) => setRatios((current) => ({ ...current, [name]: Number(value) }))} keyboardType="numeric" />
            ))}
          </View>
          <ActionButton title="Calculate daily targets" onPress={calculateTargets} />
          {target && <Text style={styles.result}>TDEE {target.tdee} kcal · Goal {target.calories} kcal{target.bmr ? ` · BMR ${target.bmr} kcal` : ""}{"\n"}Protein {macros.protein}g · Carbs {macros.carbs}g · Fat {macros.fat}g</Text>}
          {!!(values.bodyFat || values.smm) && <Text style={styles.muted}>Saved metrics: {values.bodyFat ? `${values.bodyFat}% body fat` : ""}{values.bodyFat && values.smm ? " · " : ""}{values.smm ? `${values.smm} kg muscle` : ""}</Text>}
        </Card>

        <Card eyebrow="A LITTLE AT A TIME" title="Log a meal">
          <Field label="Food or ingredient" value={foodName} onChangeText={setFoodName} placeholder="e.g. oatmeal with banana" />
          <Field label="Calories" value={foodCalories} onChangeText={setFoodCalories} keyboardType="numeric" />
          <ActionButton title="Add meal" onPress={() => saveMeal()} />
          <ActionButton title="Choose food photo" secondary onPress={estimatePhoto} />
          {entries.filter((entry) => entry.date === today.date).map((entry) => (
            <Text style={styles.listRow} key={entry.id}>{entry.name}<Text style={styles.listValue}>  {entry.calories} kcal</Text></Text>
          ))}
        </Card>

        <Card eyebrow="YOUR WEEK, AT A GLANCE" title="Calorie history">
          <View style={styles.chart}>
            {history.map((day) => (
              <View style={styles.chartColumn} key={day.date}>
                <Text style={styles.chartValue}>{day.calories || "—"}</Text>
                <View style={styles.barTrack}><View style={[styles.bar, { height: `${day.calories ? Math.max((day.calories / maxHistory) * 100, 5) : 3}%` }]} /></View>
                <Text style={styles.chartDay}>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(`${day.date}T12:00:00`))}</Text>
              </View>
            ))}
          </View>
        </Card>

        <Card eyebrow="MADE FOR YOUR MACROS" title="Meal ideas">
          <Field label="Ingredients you have" value={ingredients} onChangeText={setIngredients} placeholder="tofu, broccoli, rice" />
          {recipes.map((recipe) => (
            <View style={styles.recipe} key={recipe.name}>
              <Text style={styles.recipeTitle}>{recipe.name}</Text>
              <Text style={styles.result}>{recipe.calories} kcal · P {recipe.protein}g · C {recipe.carbs}g · F {recipe.fat}g</Text>
              <Text style={styles.muted}>{recipe.preparation}</Text>
            </View>
          ))}
        </Card>

        <ActionButton title="Sync Health Connect" secondary onPress={syncHealthConnect} />
        {!!integrationStatus && <Text style={styles.status}>{integrationStatus}</Text>}
        <Text style={styles.disclaimer}>Estimates are for general tracking only, not medical advice. AI and Health Connect require configured services.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({ eyebrow, title, children }) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput {...props} style={styles.input} placeholderTextColor="#98a49c" />
    </View>
  );
}

function Choice({ label, options, value, onSelect }) {
  return (
    <View style={styles.choiceBlock}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.choices}>
        {options.map(([option, title]) => (
          <Pressable key={option} onPress={() => onSelect(option)} style={[styles.choice, value === option && styles.selectedChoice]}>
            <Text style={[styles.choiceText, value === option && styles.selectedChoiceText]}>{title}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ActionButton({ title, secondary = false, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.button, secondary && styles.secondaryButton]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6f7f2" },
  page: { padding: 20, paddingBottom: 40 },
  brand: { color: "#1e342c", fontSize: 20, fontWeight: "700", marginBottom: 24 },
  eyebrow: { color: "#2f654b", fontSize: 10, fontWeight: "700", letterSpacing: 1.5, marginBottom: 8 },
  title: { color: "#1e342c", fontSize: 30, fontWeight: "700", marginBottom: 18 },
  summary: { backgroundColor: "#2f654b", borderRadius: 12, padding: 19, marginBottom: 15 },
  label: { color: "#52645a", fontSize: 11, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  total: { color: "#fff", fontSize: 32, fontWeight: "700", marginVertical: 4 },
  unit: { color: "#d8e5da", fontSize: 14 },
  muted: { color: "#75827b", fontSize: 11, lineHeight: 17, marginTop: 5 },
  progress: { height: 5, borderRadius: 5, backgroundColor: "#ffffff40", marginVertical: 12 },
  progressFill: { height: 5, borderRadius: 5, backgroundColor: "#d2e77a" },
  card: { backgroundColor: "#fff", borderColor: "#e6eae3", borderWidth: 1, borderRadius: 12, padding: 17, marginBottom: 15 },
  cardTitle: { color: "#1e342c", fontSize: 21, fontWeight: "700", marginBottom: 9 },
  twoColumns: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  field: { width: "48%", marginBottom: 6 },
  input: { minHeight: 39, borderColor: "#e6eae3", borderWidth: 1, borderRadius: 6, paddingHorizontal: 9, color: "#1e342c", fontSize: 13 },
  choiceBlock: { marginBottom: 9 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  choice: { paddingVertical: 8, paddingHorizontal: 11, borderRadius: 6, borderWidth: 1, borderColor: "#e6eae3" },
  selectedChoice: { backgroundColor: "#e8f0e8", borderColor: "#2f654b" },
  choiceText: { color: "#75827b", fontSize: 10 },
  selectedChoiceText: { color: "#2f654b", fontWeight: "700" },
  ratioRow: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  button: { minHeight: 42, backgroundColor: "#2f654b", borderRadius: 6, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, marginTop: 8 },
  buttonText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  secondaryButton: { backgroundColor: "#edf3eb" },
  secondaryButtonText: { color: "#2f654b" },
  result: { color: "#2f654b", fontSize: 11, lineHeight: 18, fontWeight: "600", marginTop: 10 },
  listRow: { color: "#40534a", fontSize: 12, borderTopWidth: 1, borderColor: "#e6eae3", paddingVertical: 10, marginTop: 8 },
  listValue: { color: "#2f654b", fontWeight: "700" },
  chart: { height: 125, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingTop: 12 },
  chartColumn: { flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" },
  chartValue: { color: "#75827b", fontSize: 8 },
  barTrack: { height: 83, width: 18, justifyContent: "flex-end", marginVertical: 4 },
  bar: { minHeight: 3, width: 18, borderRadius: 4, backgroundColor: "#87a58b" },
  chartDay: { color: "#75827b", fontSize: 8 },
  recipe: { borderTopWidth: 1, borderColor: "#e6eae3", paddingTop: 10, marginTop: 10 },
  recipeTitle: { color: "#1e342c", fontSize: 14, fontWeight: "700" },
  status: { color: "#52645a", fontSize: 11, textAlign: "center", marginVertical: 10 },
  disclaimer: { color: "#98a39b", fontSize: 10, lineHeight: 15, textAlign: "center", marginTop: 12 },
});
