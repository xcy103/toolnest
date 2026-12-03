import { strict as assert } from "node:assert";
import { test } from "node:test";
import { ConvertError, csvToJson, jsonToCsv, parseCsv } from "./csv.ts";

const opts = { delimiter: "," as const, header: true, inferTypes: true };

test("converter reports the source start line of a record with the wrong width", () => {
  for (const ending of ["\n", "\r", "\r\n"]) {
    const text = ["a,b", '"one', 'two",3', "", '"missing', 'column"'].join(ending);
    for (const header of [true, false]) {
      assert.throws(() => csvToJson(text, { ...opts, header }),
        (error) => error instanceof ConvertError && error.key === "csvRagged" && error.values.line === 5);
    }
  }
});

test("rejects text after a closing quote and quotes inside unquoted fields", () => {
  for (const text of ['name\n"Ada"x', 'name\nAd"a', 'name\n"Ada" ', 'name\n""x']) {
    assert.throws(() => parseCsv(text, ","),
      (error) => error instanceof ConvertError && error.key === "csvInvalidQuote" && error.values.line === 2);
  }
});

test("quote errors report physical lines across multiline cells and every line ending", () => {
  for (const ending of ["\n", "\r", "\r\n"]) {
    assert.throws(() => parseCsv(`name${ending}"first${ending}second"x`, ","),
      (error) => error instanceof ConvertError && error.key === "csvInvalidQuote" && error.values.line === 3);
    assert.throws(() => parseCsv(`name${ending}"first${ending}second"${ending}"unclosed`, ","),
      (error) => error instanceof ConvertError && error.key === "csvUnclosedQuote" && error.values.line === 4);
  }
});

test("valid quoted endings, escaped quotes and multiline cells remain intact", () => {
  for (const delimiter of [",", ";", "\t"] as const) {
    assert.deepEqual(parseCsv(`"a""b"${delimiter}"line\r\nnext"\r\n""${delimiter}plain`, delimiter),
      [['a"b', "line\r\nnext"], ["", "plain"]]);
  }
});

test("keeps unsafe integer identifiers as strings instead of rounding them", () => {
  for (const value of ["9007199254740993", "-9007199254740993", "12345678901234567890", "1e20", "9.007199254740993e15"]) {
    assert.deepEqual(csvToJson(`id\n${value}`, opts), [{ id: value }]);
  }
  assert.deepEqual(csvToJson('id\n" 9007199254740993 "', opts), [{ id: " 9007199254740993 " }]);
});

test("inference preserves nonzero magnitudes that underflow and still recognizes zero", () => {
  const text = 'value\n1e-400\n-1e-400\n" 2e-999 "\n0e-400\n0.000E-900\n5e-324';
  assert.deepEqual(csvToJson(text, opts).map(({ value }) => value),
    ["1e-400", "-1e-400", " 2e-999 ", 0, 0, Number.MIN_VALUE]);
});

test("retains safe integer boundaries and ordinary inferred values", () => {
  assert.deepEqual(csvToJson("max,min,decimal,negative,zero,flag,nil\n9007199254740991,-9007199254740991,1.25,-2,0,true,null", opts), [{
    max: Number.MAX_SAFE_INTEGER, min: Number.MIN_SAFE_INTEGER, decimal: 1.25,
    negative: -2, zero: 0, flag: true, nil: null,
  }]);
  assert.deepEqual(csvToJson("id\n9007199254740991", { ...opts, inferTypes: false }), [{ id: "9007199254740991" }]);
});

test("rejects duplicate CSV headers before they overwrite a column", () => {
  assert.throws(() => csvToJson("name,name\nAda,Grace", opts),
    (error) => error instanceof ConvertError && error.key === "csvDuplicateHeader" &&
      error.values.column === 2 && error.values.name === "name");
  failsWith(() => csvToJson("name,name", opts), "csvDuplicateHeader");
});

test("detects collisions after trimming or generating empty-header names", () => {
  for (const csv of ["name, name \nAda,Grace", "column2,\nAda,Grace", ",column1\nAda,Grace"]) {
    failsWith(() => csvToJson(csv, opts), "csvDuplicateHeader");
  }
});

test("does not conflate case-distinct headers or change headerless data", () => {
  assert.deepEqual(csvToJson("Name,name\nAda,Grace", opts), [{ Name: "Ada", name: "Grace" }]);
  assert.deepEqual(csvToJson("name,name\nAda,Grace", { ...opts, header: false }), [
    { column1: "name", column2: "name" }, { column1: "Ada", column2: "Grace" },
  ]);
});

test("detects special-name duplicates with every supported delimiter", () => {
  for (const delimiter of [",", ";", "\t"] as const) {
    failsWith(() => csvToJson(`__proto__${delimiter}__proto__\n1${delimiter}2`, { ...opts, delimiter }), "csvDuplicateHeader");
  }
});

test("preserves quoted empty records while still dropping bare blank lines", () => {
  for (const ending of ["\n", "\r\n", "\r"]) {
    assert.deepEqual(parseCsv(`name${ending}""${ending}${ending}""`, ","), [["name"], [""], [""]]);
  }
  assert.deepEqual(parseCsv('""', ","), [[""]]);
  assert.deepEqual(csvToJson('name\n""', opts), [{ name: "" }]);
});

test("round trips single-column empty values without losing records", () => {
  const input = '[{"name":""},{"name":"Ada"},{"name":""}]';
  for (const delimiter of [",", ";", "\t"] as const) {
    const csv = jsonToCsv(input, delimiter);
    assert.equal(csv, 'name\n""\nAda\n""');
    assert.deepEqual(csvToJson(csv, { ...opts, delimiter }), JSON.parse(input));
  }
});

test("counts parsed records rather than embedded line breaks", () => {
  const csv = jsonToCsv('[{"note":"first\\nsecond"},{"note":""}]', ",");
  assert.equal(parseCsv(csv, ",").length - 1, 2);
});

test("preserves prototype-named CSV columns as ordinary own properties", () => {
  for (const inferTypes of [true, false]) {
    const [row] = csvToJson("__proto__,constructor,toString\n42,local,text", { ...opts, inferTypes });
    assert.equal(Object.getPrototypeOf(row), Object.prototype);
    assert.ok(Object.hasOwn(row, "__proto__"));
    assert.equal(row["__proto__"], inferTypes ? 42 : "42");
    assert.equal(row.constructor, "local");
    assert.equal(row.toString, "text");
    assert.deepEqual(JSON.parse(JSON.stringify(row)), JSON.parse(`{"__proto__":${inferTypes ? "42" : '"42"'},"constructor":"local","toString":"text"}`));
  }
});

test("leaves missing prototype-named fields blank rather than reading inherited values", () => {
  const input = '[{"__proto__":"kept","constructor":"local","toString":"text"},{"name":"Ada"}]';
  assert.equal(jsonToCsv(input, ","), "__proto__,constructor,toString,name\nkept,local,text,\n,,,Ada");
});

test("round trips special headers with quoted delimiters and multiline values", () => {
  const input = '[{"__proto__":"a,b","constructor":"line\\nnext","toString":"quote\\\"here"}]';
  const result = csvToJson(jsonToCsv(input, ";"), { ...opts, delimiter: ";", inferTypes: false });
  assert.deepEqual(result, JSON.parse(input));
});

test("accepts a leading BOM without stripping BOMs inside cells", () => {
  assert.deepEqual(parseCsv('\uFEFF"name,tag",value\r\nAda,2', ","), [
    ["name,tag", "value"], ["Ada", "2"],
  ]);
  assert.deepEqual(parseCsv('name,note\nAda,"x\uFEFFy"', ","), [
    ["name", "note"], ["Ada", "x\uFEFFy"],
  ]);
  assert.deepEqual(parseCsv("\uFEFF", ","), []);
  assert.deepEqual(csvToJson('\uFEFF"name,tag",value\nAda,2', opts), [
    { "name,tag": "Ada", value: 2 },
  ]);
});

/** Assert that `fn` fails with a specific error identifier. */
function failsWith(fn: () => unknown, key: string) {
  assert.throws(
    fn,
    (err: unknown) => err instanceof ConvertError && err.key === key,
    `expected failure with ${key}`,
  );
}

test("parses the RFC 4180 quoting rules", () => {
  assert.deepEqual(parseCsv("a,b\n1,2", ","), [["a", "b"], ["1", "2"]]);
  // A quoted field may contain the delimiter…
  assert.deepEqual(parseCsv('a,b\n"x,y",2', ","), [["a", "b"], ["x,y", "2"]]);
  // …a doubled quote, which means one literal quote…
  assert.deepEqual(parseCsv('a\n"he said ""hi"""', ","), [["a"], ['he said "hi"']]);
  // …and even a line break.
  assert.deepEqual(parseCsv('a,b\n"l1\nl2",2', ","), [["a", "b"], ["l1\nl2", "2"]]);
});

test("accepts every line ending, and drops blank lines", () => {
  assert.deepEqual(parseCsv("a,b\r\n1,2\r\n", ","), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a,b\r1,2", ","), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a,b\n\n1,2\n\n", ","), [["a", "b"], ["1", "2"]]);
});

test("keeps empty fields and supports other delimiters", () => {
  assert.deepEqual(parseCsv("a,b,c\n1,,3", ","), [["a", "b", "c"], ["1", "", "3"]]);
  assert.deepEqual(parseCsv("a;b\n1;2", ";"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a\tb\n1\t2", "\t"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("", ","), []);
});

test("an unclosed quote is an error, with the line it opened on", () => {
  failsWith(() => parseCsv('a,b\n"oops,2', ","), "csvUnclosedQuote");
});

test("csv → json uses the header row", () => {
  assert.deepEqual(csvToJson("name,age\nAda,36", { ...opts, inferTypes: false }), [
    { name: "Ada", age: "36" },
  ]);
  assert.deepEqual(csvToJson("a,b", opts), []);
  // Missing header cells still produce usable keys.
  assert.deepEqual(csvToJson("name,\nAda,x", { ...opts, inferTypes: false }), [
    { name: "Ada", column2: "x" },
  ]);
  assert.deepEqual(csvToJson("Ada,36", { ...opts, header: false }), [
    { column1: "Ada", column2: 36 },
  ]);
});

test("type detection stays conservative", () => {
  assert.deepEqual(csvToJson("name,age,ok,nil\nAda,36,true,null", opts), [
    { name: "Ada", age: 36, ok: true, nil: null },
  ]);
  // Leading zeros mean an identifier, not a number — turning 007 into 7 loses data.
  assert.deepEqual(csvToJson("code\n007", opts), [{ code: "007" }]);
});

test("a row with the wrong number of fields is reported, not guessed at", () => {
  failsWith(() => csvToJson("a,b\n1,2,3", opts), "csvRagged");
});

test("json → csv builds columns from the union of keys", () => {
  assert.equal(jsonToCsv('[{"a":1,"b":"x"},{"a":2,"b":"y"}]', ","), "a,b\n1,x\n2,y");
  assert.equal(jsonToCsv('[{"a":1},{"b":2}]', ","), "a,b\n1,\n,2");
  assert.equal(jsonToCsv('{"a":1}', ","), "a\n1");
  assert.equal(jsonToCsv('[{"a":null,"b":1},{"b":2}]', ","), "a,b\n,1\n,2");
  assert.equal(jsonToCsv('[{"a":1,"b":2}]', ";"), "a;b\n1;2");
});

test("json → csv quotes whatever would break a row", () => {
  assert.equal(
    jsonToCsv('[{"a":"x,y","b":"he \\"hi\\"","c":"l1\\nl2"}]', ","),
    'a,b,c\n"x,y","he ""hi""","l1\nl2"',
  );
  // Leading whitespace survives only if the field is quoted.
  assert.equal(jsonToCsv('[{"a":" x"}]', ","), 'a\n" x"');
  // A cell can't hold an object, so nested values keep their JSON form.
  assert.equal(jsonToCsv('[{"a":{"x":1},"b":[1,2]}]', ","), 'a,b\n"{""x"":1}","[1,2]"');
});

test("json → csv rejects input that isn't a table", () => {
  failsWith(() => jsonToCsv("{oops", ","), "jsonSyntax");
  failsWith(() => jsonToCsv("[1,2,3]", ","), "jsonNotTabular");
  failsWith(() => jsonToCsv("[]", ","), "jsonEmpty");
});

test("survives a round trip through the hard cases", () => {
  const original = [
    { name: "Ada, L", note: 'said "hi"', n: 1 },
    { name: "Bob", note: "multi\nline", n: 2 },
  ];
  const csv = jsonToCsv(JSON.stringify(original), ",");
  assert.deepEqual(csvToJson(csv, opts), original);
});
