import { strict as assert } from "node:assert";
import { test } from "node:test";
import { computeStats } from "./word-counter.ts";

test("counts mixed line endings and explicit Unicode paragraph breaks", () => {
  for (const newline of ["\n", "\r", "\r\n", "\u2028"]) {
    const stats = computeStats(["one", "two", "  ", "three", ""].join(newline));
    assert.equal(stats.lines, 5);
    assert.equal(stats.paragraphs, 2);
  }
  const mixed = computeStats("one\r\rtwo\u2028three\u2029four");
  assert.equal(mixed.lines, 5);
  assert.equal(mixed.paragraphs, 3);
  assert.equal(computeStats("\u2029 \r\n\u2029").paragraphs, 0);
  assert.equal(computeStats("").lines, 0);
});

test("keeps marks and internal apostrophes in words while counting each Han character", () => {
  assert.equal(computeStats("naïve nai\u0308ve हिन्दी").words, 3);
  assert.equal(computeStats("中文don't stop ’til l’été").words, 6);
  assert.equal(computeStats("a''b").words, 2);
  assert.equal(computeStats("\u0301 ’ 👨‍👩‍👧‍👦").words, 0);
  assert.equal(computeStats("can't ".repeat(200)).minutes, 1);
  assert.equal(computeStats("can't ".repeat(201)).minutes, 2);
});

test("counts joined emoji, flags, supplementary Han and accent sequences as single characters", () => {
  const stats = computeStats("👨‍👩‍👧‍👦 👍🏽🇨🇳\n𠀀e\u0301");
  assert.equal(stats.characters, 7);
  assert.equal(stats.charactersNoSpaces, 5);
  assert.equal(stats.lines, 2);
  assert.equal(computeStats("").characters, 0);
  assert.equal(computeStats(" \t\n").charactersNoSpaces, 0);
});
