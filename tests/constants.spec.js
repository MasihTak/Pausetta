import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  CATEGORY_BY_KEY,
  HALF_HOUR_TIME_OPTIONS,
  IDLE_OPTIONS,
  INTERVAL_OPTIONS,
  SNOOZE_MINUTES,
} from "../src/constants/categories.js";
import { ONBOARDING_SLIDES } from "../src/constants/onboarding.js";
import { useFreshApp } from "./helpers.js";

// The labels read the chosen language from the settings store.
useFreshApp();

describe("categories", () => {
  it("covers the four reminder categories Rust knows about", () => {
    expect(CATEGORIES.map((category) => category.key)).toEqual([
      "eye",
      "posture",
      "movement",
      "hydration",
    ]);
  });

  it("gives every category toast copy", () => {
    for (const category of CATEGORIES) {
      expect(category.label).toBeTruthy();
      expect(category.description).toBeTruthy();
      expect(category.toast).toMatchObject({
        body: expect.any(String),
        cue: expect.any(String),
        action: expect.any(String),
      });
    }
  });

  it("gives every category its icon and toast cue, so none renders blank", () => {
    for (const category of CATEGORIES) {
      expect(category.icon, `${category.key} icon`).toBeTruthy();
      expect(category.toast.cueVisual, `${category.key} cue`).toBeTruthy();
    }
  });

  it("indexes categories by key", () => {
    expect(Object.keys(CATEGORY_BY_KEY)).toHaveLength(CATEGORIES.length);
    expect(CATEGORY_BY_KEY.eye).toBe(CATEGORIES[0]);
  });

  it("builds its options from the numbers Rust injects", () => {
    expect(INTERVAL_OPTIONS).toEqual([
      { value: 15, label: "15 min" },
      { value: 20, label: "20 min" },
      { value: 30, label: "30 min" },
      { value: 45, label: "45 min" },
      { value: 60, label: "60 min" },
    ]);
    expect(IDLE_OPTIONS.map((option) => option.value)).toEqual([3, 5, 10, 15, 30]);
    expect(SNOOZE_MINUTES).toBe(10);
  });
});

describe("half-hour time options", () => {
  it("covers a full day on the half hour", () => {
    expect(HALF_HOUR_TIME_OPTIONS).toHaveLength(48);
    expect(HALF_HOUR_TIME_OPTIONS.map((option) => option.value)).toContain("22:00");
  });

  it("stores 24h values and shows 12h labels", () => {
    const labelFor = (value) =>
      HALF_HOUR_TIME_OPTIONS.find((option) => option.value === value).label;

    expect(labelFor("00:00")).toBe("12:00 AM");
    expect(labelFor("00:30")).toBe("12:30 AM");
    expect(labelFor("09:30")).toBe("9:30 AM");
    expect(labelFor("12:00")).toBe("12:00 PM");
    expect(labelFor("13:00")).toBe("1:00 PM");
    expect(labelFor("23:30")).toBe("11:30 PM");
  });
});

describe("onboarding slides", () => {
  it("opens with a welcome and then one slide per category", () => {
    expect(ONBOARDING_SLIDES.map((slide) => slide.key)).toEqual([
      "welcome",
      ...CATEGORIES.map((category) => category.key),
    ]);
  });

  it("gives every slide a scene", () => {
    for (const slide of ONBOARDING_SLIDES) {
      expect(slide.scene, `${slide.key} scene`).toBeTruthy();
    }
  });

  it("carries an evidence note on every category slide", () => {
    for (const slide of ONBOARDING_SLIDES.slice(1)) {
      expect(slide.note).toBeTruthy();
    }
    expect(ONBOARDING_SLIDES[0].note).toBeUndefined();
  });
});
