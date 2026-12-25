"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import ToolLayout, { ToolPanel } from "@/components/ToolLayout";
import CopyButton from "@/components/CopyButton";
import { convert } from "@/lib/case-converter";

const KEYS = [
  "upper",
  "lower",
  "title",
  "sentence",
  "camel",
  "pascal",
  "snake",
  "kebab",
  "constant",
] as const;

export default function CaseConverterPage() {
  const t = useTranslations();
  const [text, setText] = useState("");

  const results = useMemo(() => convert(text), [text]);

  return (
    <ToolLayout
      title={t("tools.case-converter.name")}
      description={t("caseConverterPage.description")}
      icon="🔠"
    >
      {/* Input */}
      <ToolPanel
        label={t("caseConverterPage.inputLabel")}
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
          rows={4}
          placeholder={t("caseConverterPage.placeholder")}
          spellCheck={false}
          className="w-full resize-y rounded-lg border border-border bg-background p-3 text-sm outline-none focus:border-emerald-500"
        />
      </ToolPanel>

      {/* Results — one row per case style */}
      <ToolPanel label={t("common.result")}>
        <ul className="space-y-3">
          {KEYS.map((key) => (
            <li
              key={key}
              className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
            >
              <span className="w-44 shrink-0 text-sm font-semibold text-foreground/80">
                {t(`caseConverterPage.${key}`)}
              </span>
              <code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-background p-2.5 font-mono text-xs text-foreground/90 sm:text-sm">
                {results[key]}
              </code>
              <CopyButton value={results[key]} className="shrink-0" />
            </li>
          ))}
        </ul>
      </ToolPanel>
    </ToolLayout>
  );
}
