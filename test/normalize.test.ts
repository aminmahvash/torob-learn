import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePersian, tokenize } from "../lib/search/normalize.ts";

test("normalizes Arabic Yeh and Kaf to the Persian form", () => {
  assert.equal(normalizePersian("ي ی ك ک ماشين"), "ی ی ک ک ماشین");
});

test("normalizes Persian and Arabic digits", () => {
  assert.equal(normalizePersian("۰۱۲۳۴۵۶۷۸۹"), "0123456789");
  assert.equal(normalizePersian("٠١٢٣٤٥٦٧٨٩"), "0123456789");
});

test("lowercases Latin text and removes Arabic diacritics and Tatweel", () => {
  assert.equal(normalizePersian("پَـایتُون PYTHON"), "پایتون python");
});

test("collapses whitespace and handles empty text", () => {
  assert.equal(normalizePersian("  آموزش\n\t پایتون  "), "آموزش پایتون");
  assert.equal(normalizePersian(""), "");
  assert.deepEqual(tokenize("  ! ‌ "), []);
});

test("recognizes the same technical terms across scripts and separators", () => {
  assert.deepEqual(tokenize("پایتون، PYTHON"), ["python", "python"]);
  assert.deepEqual(tokenize("برنامه‌نویسی"), tokenize("برنامه نویسی"));
  assert.deepEqual(tokenize("یادگیری ماشين و Machine-Learning"), ["machine-learning", "و", "machine-learning"]);
  assert.deepEqual(tokenize("جاوا‌اسکریپت JavaScript"), ["javascript", "javascript"]);
  assert.deepEqual(tokenize("Pythonista کپایتون"), ["pythonista", "کپایتون"]);
});
