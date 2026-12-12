import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import App from "../src/App.vue";
import ReminderToast from "../src/components/ReminderToast.vue";
import { CATEGORIES, HALF_HOUR_TIME_OPTIONS } from "../src/constants/categories.js";
import { t } from "../src/i18n.js";
import { useSettingsStore } from "../src/stores/settings.js";
import { invoke, listen } from "./setup.js";
import { makeSettings, useFreshApp } from "./helpers.js";

// Each file's texts carry their own marker, so a screen shows which file every text came from.
const { MARKERS, markedTexts } = vi.hoisted(() => {
  const MARKERS = { en: ["⟦", "⟧"], it: ["⟪", "⟫"] };
  const mark = (node, [open, close]) =>
    typeof node === "string"
      ? `${open}${node}${close}`
      : Object.fromEntries(
          Object.entries(node).map(([key, value]) => [key, mark(value, [open, close])]),
        );
  const markedTexts = async (importOriginal, language) => ({
    default: mark((await importOriginal()).default, MARKERS[language]),
  });
  return { MARKERS, markedTexts };
});

vi.mock("../src/locales/en.json", (importOriginal) => markedTexts(importOriginal, "en"));
vi.mock("../src/locales/it.json", (importOriginal) => markedTexts(importOriginal, "it"));

/** Shown the same in every language. */
const UNTRANSLATED = ["Pausetta", "MasihTak", "GitHub", "GPL-3.0", "English", "Italiano", "AM", "PM"];
const TEXT_ATTRIBUTES = ["aria-label", "title", "alt", "placeholder"];

const inMinutes = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();
const mounted = [];

useFreshApp();

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  window.__PAUSETTA_LANGUAGE__ = { system: "en", preference: "system" };
  delete window.__PAUSETTA_SCREEN__;
  delete window.__PAUSETTA_REMINDER_CATEGORY__;
  // jsdom keeps the page between tests, so one test's lang would pass the next one's check.
  document.documentElement.lang = "";
});

async function mountAttached(component) {
  const wrapper = mount(component, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

/** Every text and accessible name currently on screen. */
function visibleTexts() {
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode.textContent);
  for (const element of document.body.querySelectorAll("*")) {
    texts.push(...TEXT_ATTRIBUTES.map((name) => element.getAttribute(name) ?? ""));
  }
  return texts.map((text) => text.trim()).filter(Boolean);
}

function removeMarked(text, [open, close]) {
  const innermost = new RegExp(`${open}[^${open}${close}]*${close}`, "g");
  let remaining = text;
  while (innermost.test(remaining)) remaining = remaining.replace(innermost, "");
  return remaining;
}

function expectOnlyTextsIn(language) {
  const [otherOpen] = MARKERS[language === "en" ? "it" : "en"];
  const texts = visibleTexts();
  expect(texts.length).toBeGreaterThan(0);
  // Checked first: removing marked text would also drop the other language nested inside it.
  expect(texts.filter((text) => text.includes(otherOpen))).toEqual([]);

  const unmarked = texts.filter((text) => {
    const rest = UNTRANSLATED.reduce(
      (remaining, name) => remaining.replaceAll(name, ""),
      removeMarked(text, MARKERS[language]),
    );
    return /\p{L}/u.test(rest);
  });
  expect(unmarked).toEqual([]);
}

async function checkScreen(language, component, arrange) {
  const wrapper = await mountAttached(component);
  await arrange?.(wrapper);
  await flushPromises();
  expectOnlyTextsIn(language);
  mounted.splice(mounted.indexOf(wrapper), 1);
  wrapper.unmount();
}

describe.each(["en", "it"])("every screen, in %s", (language) => {
  const settingsWith = (overrides) => {
    window.__PAUSETTA_LANGUAGE__ = { system: language, preference: "system" };
    invoke.mockImplementation(async (command) =>
      command === "get_settings" ? makeSettings(overrides) : null,
    );
  };

  it("Settings", async () => {
    settingsWith();
    await checkScreen(language, App);
  });

  it("About", async () => {
    settingsWith();
    window.__PAUSETTA_SCREEN__ = "about";
    await checkScreen(language, App);
  });

  it("every onboarding slide, including the last one's button", async () => {
    settingsWith({ onboardingCompleted: false });
    await checkScreen(language, App);
    await checkScreen(language, App, (app) => app.findAll(".dots__dot").at(-1).trigger("click"));
  });

  it.each(CATEGORIES.map((category) => category.key))("the %s reminder", async (category) => {
    settingsWith();
    window.__PAUSETTA_REMINDER_CATEGORY__ = category;
    await checkScreen(language, ReminderToast);
  });

  it.each([
    ["running", null],
    ["paused for hours", { kind: "oneHour", minutes: 90 }],
    ["paused for a whole hour", { kind: "oneHour", minutes: 60 }],
    ["paused for minutes", { kind: "oneHour", minutes: 5 }],
    ["paused today", { kind: "today", minutes: 600 }],
  ])("the pause menu while %s", async (_state, pause) => {
    settingsWith({ pause: pause && { kind: pause.kind, until: inMinutes(pause.minutes) } });
    await checkScreen(language, App, (app) => app.find(".pause__button").trigger("click"));
  });

  // The details stand in for database and OS text, which stays as it is.
  it.each([
    "invalidInterval",
    "invalidIdleTime",
    "invalidQuietHours",
    "database",
    "loginItem",
  ])("the '%s' save error", async (kind) => {
    settingsWith();
    await checkScreen(language, App, async () => {
      invoke.mockRejectedValueOnce({ kind, detail: "5" });
      await useSettingsStore().resume();
    });
  });

  it("the load error", async () => {
    settingsWith();
    invoke.mockRejectedValue("5");
    await checkScreen(language, App);
  });
});

describe("the language shown", () => {
  const settingsInLanguage = (language) => makeSettings({ language });

  it.each([
    ["it", "Creato da", "Ore di silenzio", "Cura degli occhi"],
    ["en", "Built by", "Quiet hours", "Eye care"],
  ])(
    "follows a system in '%s', before and after settings load",
    async (system, footer, quietHours, eyeCare) => {
      window.__PAUSETTA_LANGUAGE__ = { system, preference: "system" };
      let finishLoading;
      invoke.mockImplementation((command) =>
        command === "get_settings"
          ? new Promise((resolve) => (finishLoading = () => resolve(makeSettings())))
          : Promise.resolve(null),
      );

      const app = await mountAttached(App);
      expect(app.find(".app-footer").text()).toContain(footer);
      expect(document.documentElement.lang).toBe(system);
      finishLoading();
      await flushPromises();
      expect(app.text()).toContain(quietHours);

      window.__PAUSETTA_REMINDER_CATEGORY__ = "eye";
      const toast = await mountAttached(ReminderToast);
      expect(toast.find(".toast__title").text()).toContain(eyeCare);
      finishLoading();
      await flushPromises();
      expect(toast.find(".toast__title").text()).toContain(eyeCare);
    },
  );

  it("fails loudly on a key no file has", () => {
    expect(() => t("pause.nothing")).toThrow('no text for "pause.nothing"');
  });

  it("uses the saved choice, not the system, before settings load", async () => {
    window.__PAUSETTA_LANGUAGE__ = { system: "en", preference: "it" };
    invoke.mockReturnValue(new Promise(() => {}));

    const app = await mountAttached(App);

    expect(app.find(".app-footer").text()).toContain("Creato da");
  });

  it("changes as soon as another language is picked in Settings", async () => {
    const app = await mountAttached(App);
    expect(app.text()).toContain("Quiet hours");

    invoke.mockResolvedValueOnce(settingsInLanguage("it"));
    await app.find('select[aria-label*="Language"]').setValue("it");
    await flushPromises();

    expect(invoke).toHaveBeenLastCalledWith("update_settings", {
      settings: expect.objectContaining({ language: "it" }),
    });
    expect(app.text()).toContain("Ore di silenzio");
    expect(document.documentElement.lang).toBe("it");
  });

  it("marks each language's own name as that language", async () => {
    const app = await mountAttached(App);
    const options = app.findAll('select[aria-label*="Language"] option');

    expect(options.map((option) => option.attributes("lang"))).toEqual([undefined, "en", "it"]);
  });

  it("changes on a reminder already on screen, which reports its new size", async () => {
    let announceChange;
    const stopListening = vi.fn();
    listen.mockImplementation(async (event, handler) => {
      if (event === "settings-changed") announceChange = handler;
      return stopListening;
    });
    window.__PAUSETTA_REMINDER_CATEGORY__ = "eye";
    const toast = await mountAttached(ReminderToast);
    invoke.mockClear();

    invoke.mockResolvedValueOnce(settingsInLanguage("it"));
    announceChange();
    await flushPromises();

    expect(toast.find(".toast__title").text()).toContain("Cura degli occhi");
    expect(document.documentElement.lang).toBe("it");
    expect(invoke).toHaveBeenCalledWith("set_toast_card_bounds", expect.anything());

    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    await flushPromises();
    expect(stopListening).toHaveBeenCalledOnce();
  });

  it("keeps a reminder up when it can't listen or reload", async () => {
    listen.mockRejectedValueOnce(new Error("no listener"));
    window.__PAUSETTA_REMINDER_CATEGORY__ = "eye";

    const toast = await mountAttached(ReminderToast);

    expect(toast.find(".toast__title").exists()).toBe(true);
    expect(console.error).toHaveBeenCalled();
  });

  it("translates a save error that is already showing", async () => {
    const app = await mountAttached(App);
    invoke.mockRejectedValueOnce({ kind: "database", detail: "disk I/O error" });
    await useSettingsStore().resume();
    await flushPromises();
    expect(app.find(".save-error").text()).toContain("settings database error: disk I/O error");

    useSettingsStore().settings.language = "it";
    await flushPromises();

    expect(app.find(".save-error").text()).toContain(
      "errore del database delle impostazioni: disk I/O error",
    );
  });

  it.each([
    ["it", "22:00", "09:30"],
    ["en", "10:00 PM", "9:30 AM"],
  ])("writes times the '%s' way", async (language, evening, morning) => {
    const store = useSettingsStore();
    invoke.mockResolvedValueOnce(settingsInLanguage(language));
    await store.load();
    const labelFor = (value) =>
      HALF_HOUR_TIME_OPTIONS.find((option) => option.value === value).label;

    expect(labelFor("22:00")).toBe(evening);
    expect(labelFor("09:30")).toBe(morning);
  });
});
