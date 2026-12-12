import js from "@eslint/js";
import pluginVue from "eslint-plugin-vue";

export default [
  {
    ignores: ["node_modules", "dist", "src-tauri/target", "coverage"],
  },

  js.configs.recommended,

  ...pluginVue.configs["flat/recommended"],

  {
    languageOptions: {
      globals: {
        setInterval: "readonly",
        clearInterval: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        console: "readonly",
        window: "readonly",
        document: "readonly",
        globalThis: "readonly",
      },
    },
    files: ["**/*.{js,vue}"],
    rules: {
      "no-console": ["warn", { allow: ["error", "warn"] }],
      "no-debugger": "error",
      "vue/no-unused-vars": "error",
      "vue/max-attributes-per-line": "error",
      "vue/component-name-in-template-casing": [
        "error",
        "PascalCase",
        {
          registeredComponentsOnly: true,
          ignores: [],
          globals: [
            "Teleport",
            "Component",
            "Transition",
            "TransitionGroup",
          ],
        },
      ],
      "vue/html-self-closing": [
        "error",
        {
          html: {
            void: "always",
            normal: "always",
          },
        },
      ],
    },
  },

  {
    // Text shown to users comes from src/locales/, so it exists in every language. This
    // catches plain template text; tests/language.spec.js also covers scripts.
    files: ["**/*.vue"],
    rules: {
      "vue/no-bare-strings-in-template": [
        "error",
        {
          allowlist: ["Pausetta", "MasihTak", "GitHub", "GPL-3.0"],
          attributes: {
            "/.+/": ["title", "aria-label", "label", "description", "placeholder", "alt"],
          },
        },
      ],
    },
  },

  {
    // Tests run in jsdom, so they reach for browser globals the app itself never needs,
    // and assert on console output the app deliberately writes.
    files: ["tests/**/*.js"],
    languageOptions: {
      globals: {
        KeyboardEvent: "readonly",
        NodeFilter: "readonly",
      },
    },
    rules: {
      "no-console": "off",
    },
  },
];
