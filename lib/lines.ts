export type LineEnding = "lf" | "crlf";

export type DuplicateOptions = {
  caseSensitive: boolean;
  trimWhitespace: boolean;
  keepEmpty: boolean;
};

export type SortOptions = {
  direction: "asc" | "desc";
  caseSensitive: boolean;
  numeric: boolean;
  trimWhitespace: boolean;
  removeDuplicates: boolean;
};

function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function joinLines(lines: string[], ending: LineEnding): string {
  return lines.join(ending === "crlf" ? "\r\n" : "\n");
}

function normalizeKey(line: string, caseSensitive: boolean, trimWhitespace: boolean): string {
  const value = trimWhitespace ? line.trim() : line;
  return caseSensitive ? value : value.toLocaleLowerCase();
}

export type ListComparison = {
  intersection: string[];
  leftOnly: string[];
  rightOnly: string[];
  combined: string[];
};

export function compareLists(
  leftText: string,
  rightText: string,
  options: Pick<DuplicateOptions, "caseSensitive" | "trimWhitespace">,
): ListComparison {
  const unique = (text: string) => {
    const items = new Map<string, string>();
    if (!text) return items;
    for (const line of splitLines(text)) {
      if (!line.trim()) continue;
      const key = normalizeKey(line, options.caseSensitive, options.trimWhitespace);
      if (!items.has(key)) items.set(key, line);
    }
    return items;
  };

  const left = unique(leftText);
  const right = unique(rightText);
  const intersection: string[] = [];
  const leftOnly: string[] = [];
  const rightOnly: string[] = [];

  for (const [key, line] of left) {
    (right.has(key) ? intersection : leftOnly).push(line);
  }
  for (const [key, line] of right) {
    if (!left.has(key)) rightOnly.push(line);
  }

  return {
    intersection,
    leftOnly,
    rightOnly,
    combined: [...left.values(), ...rightOnly],
  };
}

export function removeDuplicateLines(
  text: string,
  options: DuplicateOptions,
  ending: LineEnding = "lf",
): { output: string; removed: number; kept: number } {
  if (text === "") return { output: "", removed: 0, kept: 0 };

  const seen = new Set<string>();
  const output: string[] = [];
  let removed = 0;

  for (const line of splitLines(text)) {
    const key = normalizeKey(line, options.caseSensitive, options.trimWhitespace);
    if (!options.keepEmpty && key === "") {
      removed++;
      continue;
    }
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    output.push(line);
  }

  return { output: joinLines(output, ending), removed, kept: output.length };
}

function compareLines(a: string, b: string, options: SortOptions, collator: Intl.Collator): number {
  const left = options.trimWhitespace ? a.trim() : a;
  const right = options.trimWhitespace ? b.trim() : b;
  if (options.numeric) {
    const na = left.trim() ? Number(left) : NaN;
    const nb = right.trim() ? Number(right) : NaN;
    // Mixing numeric and lexical comparisons across groups can create cycles.
    if (Number.isFinite(na)) return Number.isFinite(nb) ? na - nb : -1;
    if (Number.isFinite(nb)) return 1;
  }
  return collator.compare(left, right);
}

export function sortLines(
  text: string,
  options: SortOptions,
  ending: LineEnding = "lf",
): { output: string; count: number } {
  if (text === "") return { output: "", count: 0 };

  const lines = options.removeDuplicates
    ? removeDuplicateLines(text, {
        caseSensitive: options.caseSensitive,
        trimWhitespace: options.trimWhitespace,
        keepEmpty: true,
      }).output.split("\n")
    : splitLines(text);

  const direction = options.direction === "desc" ? -1 : 1;
  const collator = new Intl.Collator(undefined, {
    sensitivity: options.caseSensitive ? "variant" : "accent",
    numeric: options.numeric,
  });
  const sorted = lines.sort((a, b) => direction * compareLines(a, b, options, collator));
  return { output: joinLines(sorted, ending), count: sorted.length };
}
