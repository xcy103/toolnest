"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import ToolLayout, { ToolPanel } from "@/components/ToolLayout";
import { computeStats } from "@/lib/word-counter";

export default function WordCounterPage() {
  const t = useTranslations();
  const [text, setText] = useState("");

  const stats = useMemo(() => computeStats(text), [text]);

  const tiles: { label: string; value: string }[] = [
    { label: t("wordCounterPage.characters"), value: String(stats.characters) },
    {
      label: t("wordCounterPage.charactersNoSpaces"),
      value: String(stats.charactersNoSpaces),
    },
    { label: t("wordCounterPage.words"), value: String(stats.words) },
    { label: t("wordCounterPage.lines"), value: String(stats.lines) },
    { label: t("wordCounterPage.paragraphs"), value: String(stats.paragraphs) },
    {
      label: t("wordCounterPage.readingTime"),
      value: t("wordCounterPage.readingMinutes", { n: stats.minutes }),
    },
  ];

  return (
    <ToolLayout
      title={t("tools.word-counter.name")}
      description={t("wordCounterPage.description")}
      icon="📝"
    >
      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl border border-border bg-card p-4 text-center shadow-sm"
          >
            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {tile.value}
            </div>
            <div className="mt-1 text-xs text-muted">{tile.label}</div>
          </div>
        ))}
      </div>

      {/* Input */}
      <ToolPanel
        label={t("wordCounterPage.inputLabel")}
        action={
          text ? (
            <button
              type="button"
              onClick={() => setText("")}
              className="text-sm text-muted transition hover:text-foreground"
            >
              {t("common.clear")}
            </button>
          ) : null
        }
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          placeholder={t("wordCounterPage.placeholder")}
          spellCheck={false}
          className="w-full resize-y rounded-lg border border-border bg-background p-3 text-sm outline-none focus:border-emerald-500"
        />
      </ToolPanel>
    </ToolLayout>
  );
}
