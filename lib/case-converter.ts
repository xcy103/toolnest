function capitalize(word: string): string {
  return word.toLowerCase().replace(/^./u, first => first.toUpperCase());
}

export function convert(text: string) {
  // Split camelCase and acronym boundaries without detaching combining marks.
  const spaced = text
    .replace(/([\p{Ll}\p{N}]\p{M}*)(?=\p{Lu})/gu, "$1 ")
    .replace(/(\p{Lu}\p{M}*)(?=\p{Lu}\p{M}*\p{Ll})/gu, "$1 ");
  const words = spaced.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];

  return {
    upper: text.toUpperCase(),
    lower: text.toLowerCase(),
    // Capitalize the first letter of each word, leaving punctuation in place.
    title: spaced
      .toLowerCase()
      .replace(/(^|[^\p{L}\p{N}\p{M}'’])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase()),
    // Capitalize the first letter of each sentence.
    sentence: spaced
      .toLowerCase()
      .replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase()),
    camel: words
      .map((w, i) => (i === 0 ? w.toLowerCase() : capitalize(w)))
      .join(""),
    pascal: words.map(capitalize).join(""),
    snake: words.map((w) => w.toLowerCase()).join("_"),
    kebab: words.map((w) => w.toLowerCase()).join("-"),
    constant: words.map((w) => w.toUpperCase()).join("_"),
  };
}
