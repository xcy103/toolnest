import { strict as assert } from "node:assert";
import { test } from "node:test";
import { convert } from "./case-converter.ts";

test("title case distinguishes opening quotes from internal apostrophes", () => {
  assert.equal(convert("'hello world' and ’hello’").title, "'Hello World' And ’Hello’");
  assert.equal(convert("don't rock’n’roll cafe\u0301's").title, "Don't Rock’n’roll Cafe\u0301's");
});

test("sentence case respects quotes, brackets and full-width sentence endings", () => {
  assert.equal(convert('  “hello!”  (next.)\n"again?" yes.').sentence,
    '  “Hello!”  (Next.)\n"Again?" Yes.');
  assert.equal(convert("你好。hello！“again？”next").sentence, "你好。Hello！“Again？”Next");
  assert.equal(convert("visit example.org for v1.2. done").sentence,
    "Visit example.org for v1.2. Done");
});

test("keeps combining marks inside words and at camel case boundaries", () => {
  const result = convert("nai\u0308ve cafe\u0301Menu हिन्दी");
  assert.equal(result.snake, "nai\u0308ve_cafe\u0301_menu_हिन्दी");
  assert.equal(result.title, "Nai\u0308ve Cafe\u0301 Menu हिन्दी");
  assert.equal(convert("❤️ 𐐨word").pascal, "𐐀word");
  assert.equal(convert("HTTPServer_v2Beta").camel, "httpServerV2Beta");
});
