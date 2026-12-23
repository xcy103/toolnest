type Stats = {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  lines: number;
  paragraphs: number;
  minutes: number;
};

const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : null;

function countCharacters(text: string) {
  let characters = 0;
  let charactersNoSpaces = 0;
  // Older browsers can still count Unicode code points without splitting surrogate pairs.
  for (const item of segmenter ? segmenter.segment(text) : text) {
    const cluster = typeof item === "string" ? item : item.segment;
    characters++;
    if (!/^\s/u.test(cluster)) charactersNoSpaces++;
  }
  return { characters, charactersNoSpaces };
}

/**
 * Count text stats. Word counting is script-aware: CJK (Han) characters are
 * counted individually since they aren't space-separated, while runs of letters
 * or digits count as one word each.
 */
export function computeStats(text: string): Stats {
  const han = (text.match(/\p{Script=Han}/gu) ?? []).length;
  const nonHanWords = (
    text.replace(/\p{Script=Han}/gu, " ").match(/[\p{L}\p{N}]+/gu) ?? []
  ).length;
  const words = han + nonHanWords;
  const trimmed = text.trim();

  return {
    ...countCharacters(text),
    words,
    lines: text === "" ? 0 : text.split(/\n/).length,
    paragraphs:
      trimmed === ""
        ? 0
        : trimmed.split(/\n\s*\n/).filter((p) => p.trim() !== "").length,
    // Average adult reading speed ≈ 200 words per minute.
    minutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / 200)),
  };
}
