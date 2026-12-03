import { strict as assert } from "node:assert";
import { test } from "node:test";
import { ConvertError } from "./csv.ts";
import {
  CsvTableError,
  filterCsvRows,
  parseCsvTable,
  sortCsvRows,
} from "./csv-table.ts";

test("table viewer rejects malformed quote placement from the shared parser", () => {
  assert.throws(() => parseCsvTable('name\n"Ada"x', { delimiter: ",", header: true }),
    (error) => error instanceof ConvertError && error.key === "csvInvalidQuote");
});

test("table viewer reports source lines after blank lines and multiline fields", () => {
  for (const header of [true, false]) {
    assert.throws(() => parseCsvTable('a,b\r\n"one\r\ntwo",3\r\n\r\nmissing', { delimiter: ",", header }),
      (error) => error instanceof ConvertError && error.key === "csvRagged" && error.values.line === 5);
  }
});

test("sorts whitespace-only cells last in both directions without modifying source data", () => {
  const rows = [["spaces", "   "], ["ten", "10"], ["empty", ""], ["tab", "\t"], ["two", "2"], ["unicode", "\u00a0"]];
  const original = rows.map((row) => [...row]);
  assert.deepEqual(sortCsvRows(rows, 1, "asc"), [rows[4], rows[1], rows[0], rows[2], rows[3], rows[5]]);
  assert.deepEqual(sortCsvRows(rows, 1, "desc"), [rows[1], rows[4], rows[0], rows[2], rows[3], rows[5]]);
  assert.deepEqual(rows, original);
});

test("keeps zero and padded numeric values distinct from blank cells", () => {
  const rows = [["blank", " "], ["zero", "0"], ["negative", " -2 "], ["padded zero", " 0 "]];
  assert.deepEqual(sortCsvRows(rows, 1, "asc"), [rows[2], rows[1], rows[3], rows[0]]);
  assert.deepEqual(sortCsvRows(rows, 1, "desc"), [rows[1], rows[3], rows[2], rows[0]]);
});

test("keeps explicitly quoted empty data rows in a single-column table", () => {
  assert.deepEqual(parseCsvTable('name\n""\nAda\n""', { delimiter: ",", header: true }), {
    columns: ["name"], rows: [[""], ["Ada"], [""]],
  });
});

test("builds a table with or without a header", () => {
  assert.deepEqual(parseCsvTable("name,age\nAda,36", { delimiter: ",", header: true }), {
    columns: ["name", "age"],
    rows: [["Ada", "36"]],
  });
  assert.deepEqual(parseCsvTable("Ada;36", { delimiter: ";", header: false }), {
    columns: ["Column 1", "Column 2"],
    rows: [["Ada", "36"]],
  });
});

test("keeps RFC 4180 quoted cells and fills blank header names", () => {
  assert.deepEqual(parseCsvTable('name,\n"Lovelace, Ada",math', { delimiter: ",", header: true }), {
    columns: ["name", "Column 2"],
    rows: [["Lovelace, Ada", "math"]],
  });
});

test("rejects ragged rows and oversized tables", () => {
  assert.throws(
    () => parseCsvTable("a,b\n1", { delimiter: ",", header: true }),
    (error: unknown) => error instanceof ConvertError && error.key === "csvRagged",
  );
  const wide = Array.from({ length: 101 }, (_, index) => `c${index}`).join(",");
  assert.throws(
    () => parseCsvTable(wide, { delimiter: ",", header: true }),
    (error: unknown) => error instanceof CsvTableError && error.key === "csvTooManyColumns",
  );
  const tall = ["value", ...Array.from({ length: 5_001 }, () => "x")].join("\n");
  assert.throws(
    () => parseCsvTable(tall, { delimiter: ",", header: true }),
    (error: unknown) => error instanceof CsvTableError && error.key === "csvTooManyRows",
  );
  assert.throws(
    () => parseCsvTable("x".repeat(2 * 1024 * 1024 + 1), { delimiter: ",", header: true }),
    (error: unknown) => error instanceof CsvTableError && error.key === "csvTooLarge",
  );
});

test("filters across every cell without changing the source", () => {
  const rows = [["Ada", "London"], ["Grace", "New York"]];
  assert.deepEqual(filterCsvRows(rows, "YORK"), [["Grace", "New York"]]);
  assert.equal(filterCsvRows(rows, ""), rows);
});

test("sorts numbers numerically, keeps blanks last and remains stable", () => {
  const rows = [["ten", "10"], ["blank", ""], ["two", "2"], ["also two", "2"]];
  assert.deepEqual(sortCsvRows(rows, 1, "asc"), [rows[2], rows[3], rows[0], rows[1]]);
  assert.deepEqual(sortCsvRows(rows, 1, "desc"), [rows[0], rows[2], rows[3], rows[1]]);
});
