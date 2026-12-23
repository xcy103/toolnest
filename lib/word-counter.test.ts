import { strict as assert } from "node:assert";
import { test } from "node:test";
import { computeStats } from "./word-counter.ts";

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
