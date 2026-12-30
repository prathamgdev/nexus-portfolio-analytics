import { useState } from "react";
import {
  FileText,
  BookOpen,
  ChevronDown,
  Copy,
  Check,
} from "lucide-react";

import type { DocumentSource } from "../services/api";

interface DocumentCitationsProps {
  sources: DocumentSource[];
}

export default function DocumentCitations({
  sources,
}: DocumentCitationsProps) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  if (!sources.length) return null;

  const citedCount = sources.filter(
    (source) => source.cited
  ).length;

  const toggleSource = (sourceId: string) => {
    setExpanded((previous) =>
      previous.includes(sourceId)
        ? previous.filter((id) => id !== sourceId)
        : [...previous, sourceId]
    );
  };

  const copyEvidence = async (source: DocumentSource) => {
    try {
      await navigator.clipboard.writeText(
        `${source.citation}\n\n${source.text}`
      );

      setCopied(source.source_id);
      setCopyError(null);
    } catch {
      setCopyError(source.source_id);
    }
  };

  return (
    <section className="mt-5 border-t border-border pt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen size={16} className="text-primary" />

          <h3 className="text-sm font-semibold text-slate-200">
            Document Sources
          </h3>
        </div>

        <span className="text-xs text-muted">
          {citedCount} cited · {sources.length} retrieved
        </span>
      </div>

      <div className="space-y-2">
        {sources.map((source, index) => {
          const isExpanded = expanded.includes(source.source_id);

          return (
            <div
              key={source.source_id}
              className="overflow-hidden rounded-lg border border-border bg-surface"
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleSource(source.source_id)}
                className="flex w-full items-center gap-3 p-3 text-left transition hover:bg-panel"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-panel text-xs font-medium text-primary">
                  {index + 1}
                </span>

                <FileText
                  size={17}
                  className="shrink-0 text-muted"
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-200">
                    {source.filename}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    Page {source.page_number} ·{" "}
                    Similarity {source.similarity_score.toFixed(3)}
                  </p>
                </div>

                <span
                  className={`shrink-0 text-[11px] ${
                    source.cited
                      ? "text-positive"
                      : "text-muted"
                  }`}
                >
                  {source.cited ? "Cited" : "Retrieved"}
                </span>

                <ChevronDown
                  size={15}
                  className={`shrink-0 text-muted transition-transform ${
                    isExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isExpanded && (
                <div className="space-y-3 border-t border-border p-4">
                  {source.title &&
                    source.title !== source.filename && (
                      <p className="text-xs font-medium text-slate-300">
                        {source.title}
                      </p>
                    )}

                  <div className="max-h-64 overflow-y-auto whitespace-pre-wrap wrap-break-word rounded-lg border border-border bg-background p-3 text-xs leading-6 text-slate-300">
                    {source.text}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-muted">
                      {source.source_id}
                    </span>

                    <button
                      type="button"
                      onClick={() => void copyEvidence(source)}
                      className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs text-muted transition hover:text-primary"
                    >
                      {copied === source.source_id ? (
                        <Check size={13} />
                      ) : (
                        <Copy size={13} />
                      )}

                      {copied === source.source_id
                        ? "Copied"
                        : "Copy evidence"}
                    </button>
                  </div>

                  {copyError === source.source_id && (
                    <p className="text-xs text-negative">
                      Unable to copy evidence.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] leading-5 text-muted">
        Similarity measures retrieval relevance, not factual
        accuracy. Review the original evidence before relying
        on a conclusion.
      </p>
    </section>
  );
}