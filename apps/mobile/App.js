import React, { useMemo, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  buildMacroTargets,
  calculateTdee,
  getCalorieTarget,
  suggestMeals,
} from "../../packages/shared/src/index.js";

export default function App() {
  const [age, setAge] = useState("30");
  const [height, setHeight] = useState("168");
  const [weight, setWeight] = useState("65");
  const [minutes, setMinutes] = useState("30");
  const [goal, setGoal] = useState("maintain");
  const [ingredients, setIngredients] = useState("");

  const plan = useMemo(() => {
    try {
      const tdee = calculateTdee({
        age: Number(age),
        sex: "female",
        heightCm: Number(height),
        weightKg: Number(weight),
        activityMinutes: Number(minutes),
        activityLevel: "sedentary",
      });
      const calories = getCalorieTarget(tdee.tdee, goal);
      return { tdee, calories, macros: buildMacroTargets(calories, goal) };
    } catch (calculationError) {
      return { error: calculationError.message };
    }
  }, [age, height, weight, minutes, goal]);

  const meals = ingredients
    ? suggestMeals({
        ingredients: ingredients.split(",").map((item) => item.trim()),
        macros: plan?.macros,
      })
    : [];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.eyebrow}>DAILY NUTRITION</Text>
        <Text style={styles.title}>Calogries</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>Body and activity</Text>
          <View style={styles.row}>
            <Field label="Age" value={age} onChange={setAge} />
            <Field label="Height (cm)" value={height} onChange={setHeight} />
          </View>
          <View style={styles.row}>
            <Field label="Weight (kg)" value={weight} onChange={setWeight} />
            <Field label="Exercise (min)" value={minutes} onChange={setMinutes} />
          </View>
          <GoalButton active={goal === "lose"} label="Lose" onPress={() => setGoal("lose")} />
          <GoalButton active={goal === "maintain"} label="Maintain" onPress={() => setGoal("maintain")} />
          <GoalButton active={goal === "gain"} label="Gain" onPress={() => setGoal("gain")} />
          {plan && !plan.error && (
            <View style={styles.result}>
              <Text style={styles.metric}>TDEE: {plan.tdee.tdee} kcal</Text>
              <Text style={styles.metric}>Target: {plan.calories} kcal</Text>
              <Text>Protein {plan.macros.protein}g · Carbs {plan.macros.carbs}g · Fat {plan.macros.fat}g</Text>
            </View>
          )}
          {plan?.error ? <Text style={styles.error}>{plan.error}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Ingredient-based suggestions</Text>
          <TextInput
            style={styles.input}
            value={ingredients}
            onChangeText={setIngredients}
            placeholder="broccoli, salmon"
          />
          {meals.map((meal) => (
            <View key={meal.name} style={styles.meal}>
              <Text style={styles.mealName}>{meal.name}</Text>
              <Text>{meal.calories} kcal · P {meal.protein}g · C {meal.carbs}g · F {meal.fat}g</Text>
              <Text style={styles.detail}>{meal.ingredients.join(", ")}</Text>
              <Text style={styles.detail}>{meal.preparation}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        keyboardType="numeric"
        style={styles.input}
        value={value}
        onChangeText={onChange}
      />
    </View>
  );
}

function GoalButton({ active, label, onPress }) {
  return (
    <Pressable style={[styles.goalButton, active && styles.goalButtonActive]} onPress={onPress}>
      <Text style={[styles.goalText, active && styles.goalTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f3f7f1" },
  container: { padding: 24, gap: 16 },
  eyebrow: { color: "#6b7f73", fontSize: 12, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: "#18322b", fontSize: 42, fontWeight: "800", marginBottom: 8 },
  card: { backgroundColor: "white", borderRadius: 18, borderColor: "#dde7db", borderWidth: 1, padding: 16 },
  heading: { color: "#18322b", fontSize: 20, fontWeight: "800", marginBottom: 12 },
  row: { flexDirection: "row", gap: 10 },
  field: { flex: 1 },
  label: { color: "#4d655a", fontSize: 13, fontWeight: "700", marginBottom: 6 },
  input: { minHeight: 42, borderRadius: 10, borderColor: "#cad7c9", borderWidth: 1, paddingHorizontal: 10, backgroundColor: "#fbfdfb", marginBottom: 10 },
  goalButton: { borderRadius: 10, borderWidth: 1, borderColor: "#cad7c9", padding: 10, marginBottom: 8, alignItems: "center" },
  goalButtonActive: { backgroundColor: "#2f7657", borderColor: "#2f7657" },
  goalText: { color: "#18322b", fontWeight: "800" },
  goalTextActive: { color: "white" },
  result: { backgroundColor: "#eef6eb", borderRadius: 12, padding: 12, marginTop: 8, gap: 4 },
  metric: { color: "#2f7657", fontSize: 18, fontWeight: "800" },
  error: { color: "#a33a32", marginTop: 8 },
  meal: { borderTopColor: "#edf1eb", borderTopWidth: 1, paddingVertical: 10 },
  mealName: { color: "#18322b", fontSize: 16, fontWeight: "800" },
  detail: { color: "#587064", marginTop: 3 },
});
