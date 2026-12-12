import { describe, expect, it } from "vitest";
import en from "../src/locales/en.json";
import itTexts from "../src/locales/it.json";

/** Every text in a locale file, keyed by its dotted path. */
function flatten(node, prefix = "") {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`),
  );
}

const placeholdersByKey = (texts) =>
  Object.fromEntries(
    flatten(texts).map(([key, text]) => [key, (text.match(/\{\w+\}/g) ?? []).sort()]),
  );

describe("locale files", () => {
  // The diff of a failure names the missing or extra key.
  it("have the same texts, each with the same placeholders", () => {
    expect(placeholdersByKey(itTexts)).toEqual(placeholdersByKey(en));
  });

  it.each([
    ["en", en],
    ["it", itTexts],
  ])("%s has no empty text", (_language, texts) => {
    const emptyKeys = flatten(texts).filter(([, text]) => !text.trim());

    expect(emptyKeys).toEqual([]);
  });
});
