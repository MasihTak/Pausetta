import { watchEffect } from "vue";
import en from "./locales/en.json";
import itTexts from "./locales/it.json";
import { useSettingsStore } from "./stores/settings.js";

const TEXTS = { en, it: itTexts };

/** The language on screen: the saved choice, or the system's when that choice is "system". */
export function currentLanguage() {
  // Rust injects this into every window (window_script.rs). Its `preference` covers the time
  // before the settings load, so a reminder never flashes the wrong language.
  const { system, preference } = window.__PAUSETTA_LANGUAGE__;
  const chosen = useSettingsStore().settings?.language ?? preference;
  return chosen === "system" ? system : chosen;
}

/** The text at `key` (e.g. "pause.button") in the current language, with `{name}`s filled in. */
export function t(key, values = {}) {
  const text = key.split(".").reduce((node, part) => node?.[part], TEXTS[currentLanguage()]);
  if (typeof text !== "string") throw new Error(`[pausetta] no text for "${key}"`);
  return text.replace(/\{(\w+)\}/g, (placeholder, name) => values[name] ?? placeholder);
}

/** Keeps `<html lang>`, which screen readers go by, in step with the text. */
export function useDocumentLanguage() {
  watchEffect(() => (document.documentElement.lang = currentLanguage()));
}
