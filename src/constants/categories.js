import { EYE_COUNTDOWN_SECONDS } from "./eye.js";
import { currentLanguage, t } from "../i18n.js";
import EyeCue from "../components/categories/EyeCue.vue";
import EyeIcon from "../components/categories/EyeIcon.vue";
import HydrationCue from "../components/categories/HydrationCue.vue";
import HydrationIcon from "../components/categories/HydrationIcon.vue";
import MovementCue from "../components/categories/MovementCue.vue";
import MovementIcon from "../components/categories/MovementIcon.vue";
import PostureCue from "../components/categories/PostureCue.vue";
import PostureIcon from "../components/categories/PostureIcon.vue";

// Texts are getters, so they follow the language wherever they're read.
function defineCategory(key, icon, toast) {
  return {
    key,
    icon,
    get label() {
      return t(`categories.${key}.label`);
    },
    get description() {
      return t(`categories.${key}.description`);
    },
    toast: {
      ...toast,
      get body() {
        return t(`categories.${key}.body`);
      },
      get cue() {
        return t(`categories.${key}.cue`);
      },
      get action() {
        return t(`categories.${key}.action`);
      },
    },
  };
}

// A new category is one entry here, plus its icon and cue components, its texts in both files
// in src/locales/ and an onboarding slide.
export const CATEGORIES = [
  defineCategory("eye", EyeIcon, {
    cueVisual: EyeCue,
    // Outlasts the cue ring's countdown.
    autoDismissMs: (EYE_COUNTDOWN_SECONDS + 2) * 1000,
  }),
  // ANSI/HFES 100 puts the monitor slightly below eye level, not at it, as the posture cue says.
  defineCategory("posture", PostureIcon, { cueVisual: PostureCue }),
  defineCategory("movement", MovementIcon, { cueVisual: MovementCue }),
  defineCategory("hydration", HydrationIcon, { cueVisual: HydrationCue }),
];

export const CATEGORY_BY_KEY = Object.fromEntries(
  CATEGORIES.map((category) => [category.key, category]),
);

const minuteOptions = (minutesList) =>
  minutesList.map((minutes) => ({
    value: minutes,
    get label() {
      return t("duration.minutes", { minutes });
    },
  }));

// Rust owns these numbers and injects them into every window it creates (window_script.rs),
// so the frontend can't offer a value `Settings::validate` rejects.
const { intervalMinutes, idleMinutes, snoozeMinutes } = window.__PAUSETTA_OPTIONS__;
export const INTERVAL_OPTIONS = minuteOptions(intervalMinutes);
export const IDLE_OPTIONS = minuteOptions(idleMinutes);
export const SNOOZE_MINUTES = snoozeMinutes;

function formatTwelveHour(hour, minute) {
  const period = hour < 12 ? "AM" : "PM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${period}`;
}

// Stored as "HH:MM" (24h). Italian shows it as stored, English as "10:00 PM".
export const HALF_HOUR_TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  const value = `${String(hour).padStart(2, "0")}:${minute}`;
  return {
    value,
    get label() {
      return currentLanguage() === "it" ? value : formatTwelveHour(hour, minute);
    },
  };
});
