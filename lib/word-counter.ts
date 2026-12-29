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
 * Count Han characters individually. Keep combining marks and internal
 * apostrophes with the surrounding word in other scripts.
 */
export function computeStats(text: string): Stats {
  const han = (text.match(/\p{Script=Han}/gu) ?? []).length;
  const nonHanWords = (
    text.replace(/\p{Script=Han}/gu, " ")
      .match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu) ?? []
  ).length;
  const words = han + nonHanWords;
  const lines = text === "" ? [] : text.split(/\r\n|[\r\n\u2028\u2029]/u);
  // A paragraph separator ends a paragraph even without a blank line.
  const paragraphs = text.split(/\u2029/u).reduce((total, section) => {
    const normalized = section.replace(/\r\n|[\r\u2028]/gu, "\n").trim();
    return total + (normalized ? normalized.split(/\n\s*\n/).length : 0);
  }, 0);

  return {
    ...countCharacters(text),
    words,
    lines: lines.length,
    paragraphs,
    // Average adult reading speed ≈ 200 words per minute.
    minutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / 200)),
  };
}
