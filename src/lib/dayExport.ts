import type { Entry, Health, Water } from "../db";
import { MEALS, type Nutrients, sum } from "./nutrition";

const r = (n: number | undefined, d = 0) => (n === undefined ? undefined : Math.round(n * 10 ** d) / 10 ** d);

const macros = (n: Nutrients) => ({
  kcal: r(n.kcal),
  protein_g: r(n.protein, 1),
  carbs_g: r(n.carbs, 1),
  fat_g: r(n.fat, 1),
});

// Zucker/Ballaststoffe sind nicht bei jedem Lebensmittel bekannt: nur pro Eintrag, nicht in Summen.
const extras = (n: Nutrients) => ({
  ...(n.sugar != null ? { sugar_g: r(n.sugar, 1) } : {}),
  ...(n.fiber != null ? { fiber_g: r(n.fiber, 1) } : {}),
});

/**
 * Alles Gegessene eines Tages als JSON, zum Einfügen in einen KI-Chat.
 * Bewusst flach und mit Einheiten in den Feldnamen, damit es ohne Erklärung lesbar ist.
 */
export function dayExport({
  date,
  entries,
  goals,
  water,
  health,
}: {
  date: string;
  entries: Entry[];
  goals?: { kcal: number; protein: number; carbs: number; fat: number };
  water?: Water;
  health?: Health;
}) {
  const sorted = [...entries].sort((a, b) => a.createdAt - b.createdAt);
  const meals = MEALS.map((m) => {
    const list = sorted.filter((e) => e.meal === m.id);
    return {
      meal: m.label,
      total: macros(sum(list.map((e) => e.nutrients))),
      items: list.map((e) => ({
        name: e.food.name,
        ...(e.food.brand ? { brand: e.food.brand } : {}),
        ...(e.food.source === "quick"
          ? { amount: "nur Kalorien" }
          : {
              amount: r(e.amount, 1),
              unit: e.food.unit,
              ...(e.portion ? { portion: `${r(e.portion.count, 2)} × ${e.portion.label} (${r(e.portion.size, 1)} ${e.food.unit})` } : {}),
            }),
        ...macros(e.nutrients),
        ...extras(e.nutrients),
        time: new Date(e.createdAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }),
      })),
    };
  }).filter((m) => m.items.length > 0);

  return {
    app: "kalorientracker",
    type: "tagesexport",
    date,
    total: macros(sum(sorted.map((e) => e.nutrients))),
    ...(goals ? { goal: { kcal: r(goals.kcal), protein_g: r(goals.protein), carbs_g: r(goals.carbs), fat_g: r(goals.fat) } } : {}),
    ...(water?.ml ? { water_ml: water.ml } : {}),
    ...(health ? { steps: health.steps, active_kcal: r(health.activeKcal) } : {}),
    meals,
  };
}

export const dayExportText = (args: Parameters<typeof dayExport>[0]) => JSON.stringify(dayExport(args), null, 2);
