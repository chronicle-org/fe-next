// Color scheme (palette) is separate from light/dark mode: next-themes handles
// the mode, this picks the palette via data-accent on <html>.
export const COLOR_SCHEMES = [
  { value: "amber", label: "Ink & Amber", swatch: "oklch(0.69 0.14 70)" },
  { value: "pink", label: "Pink", swatch: "oklch(0.7 0.16 355)" },
] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number]["value"];

// Change this to "pink" to make pink the default for new visitors.
export const DEFAULT_COLOR_SCHEME: ColorScheme = "amber";

export const COLOR_SCHEME_STORAGE_KEY = "color-scheme";

const values = COLOR_SCHEMES.map((s) => s.value) as readonly string[];

export const isColorScheme = (v: unknown): v is ColorScheme =>
  typeof v === "string" && values.includes(v);

// Runs before paint (inlined in <head>) so the saved palette never flashes.
export const colorSchemeInitScript = `(function(){try{var v=localStorage.getItem(${JSON.stringify(
  COLOR_SCHEME_STORAGE_KEY,
)});var ok=${JSON.stringify(values)};document.documentElement.setAttribute("data-accent",ok.indexOf(v)>-1?v:${JSON.stringify(
  DEFAULT_COLOR_SCHEME,
)});}catch(e){document.documentElement.setAttribute("data-accent",${JSON.stringify(
  DEFAULT_COLOR_SCHEME,
)});}})();`;
