export const questionTypes = [
  "multiple_choice",
  "true_false",
  "identification",
  "fill_blank",
] as const;
export type Preferences = {
  count: number;
  difficulty: string;
  language: string;
  types: string[];
  saveToLibrary: boolean;
  layout: "shelf" | "list";
  mode: string;
  minutes: number;
  shuffle: boolean;
};
export const defaults: Preferences = {
  count: 10,
  difficulty: "Mixed",
  language: "English",
  types: ["multiple_choice", "true_false"],
  saveToLibrary: true,
  layout: "shelf",
  mode: "practice",
  minutes: 0,
  shuffle: true,
};
function validTypes(value: unknown): string[] {
  const types = Array.isArray(value)
    ? [
        ...new Set<string>(
          value.filter((t: unknown) =>
            questionTypes.includes(t as (typeof questionTypes)[number]),
          ),
        ),
      ]
    : [];
  return types.length ? types : [...defaults.types];
}
const key = (id: string) => `knovara.preferences.${id}`;
export function readPreferences(id?: string): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem(key(id ?? "")) ?? "{}");
    return {
      count: [5, 10, 15, 20, 30].includes(p.count) ? p.count : defaults.count,
      difficulty: ["Easy", "Medium", "Hard", "Mixed"].includes(p.difficulty)
        ? p.difficulty
        : defaults.difficulty,
      language: ["English", "Filipino"].includes(p.language)
        ? p.language
        : defaults.language,
      types: validTypes(p.types),
      saveToLibrary:
        typeof p.saveToLibrary === "boolean" ? p.saveToLibrary : true,
      layout: p.layout === "list" ? "list" : "shelf",
      mode: p.mode === "exam" ? "exam" : "practice",
      minutes: [0, 5, 10, 15, 20, 30, 60].includes(p.minutes) ? p.minutes : 0,
      shuffle: typeof p.shuffle === "boolean" ? p.shuffle : true,
    };
  } catch {
    return { ...defaults, types: [...defaults.types] };
  }
}
export function savePreferences(id: string, p: Preferences) {
  localStorage.setItem(key(id), JSON.stringify(p));
}
export type Theme = "light" | "dark" | "system";
export function readTheme(): Theme {
  try {
    const t = localStorage.getItem("knovara-theme");
    return t === "dark" || t === "light" ? t : "system";
  } catch {
    return "system";
  }
}
export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle(
    "dark",
    t === "dark" ||
      (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches),
  );
}
export function saveTheme(t: Theme) {
  localStorage.setItem("knovara-theme", t);
  applyTheme(t);
  window.dispatchEvent(new Event("knovara-theme-change"));
}
