import { strict as assert } from "node:assert";
import { test } from "node:test";
import { computeStats } from "./word-counter.ts";

test("counts joined emoji, flags, supplementary Han and accent sequences as single characters", () => {
  const stats = computeStats("👨‍👩‍👧‍👦 👍🏽🇨🇳\n𠀀e\u0301");
  assert.equal(stats.characters, 7);
  assert.equal(stats.charactersNoSpaces, 5);
  assert.equal(stats.lines, 2);
  assert.equal(computeStats("").characters, 0);
  assert.equal(computeStats(" \t\n").charactersNoSpaces, 0);
});
