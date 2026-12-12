import { t } from "../i18n.js";
import EyeScene from "../components/categories/EyeScene.vue";
import HydrationScene from "../components/categories/HydrationScene.vue";
import MovementScene from "../components/categories/MovementScene.vue";
import PostureScene from "../components/categories/PostureScene.vue";
import WelcomeScene from "../components/categories/WelcomeScene.vue";

// A category slide is titled like its category; its texts follow the language.
function defineCategorySlide(key, scene) {
  return {
    key,
    scene,
    get title() {
      return t(`categories.${key}.label`);
    },
    get body() {
      return t(`onboarding.${key}.body`);
    },
    get note() {
      return t(`onboarding.${key}.note`);
    },
  };
}

// One slide per reminder category, after a welcome.
export const ONBOARDING_SLIDES = [
  {
    key: "welcome",
    scene: WelcomeScene,
    get title() {
      return t("onboarding.welcome.title");
    },
    get body() {
      return t("onboarding.welcome.body");
    },
  },
  defineCategorySlide("eye", EyeScene),
  defineCategorySlide("posture", PostureScene),
  defineCategorySlide("movement", MovementScene),
  defineCategorySlide("hydration", HydrationScene),
];
