import type { DocumentSource } from "../services/api";

export function validateSources(
  sources: unknown
): DocumentSource[] {
  if (!Array.isArray(sources)) return [];

  const unique = new Map<string, DocumentSource>();

  for (const source of sources) {
    if (
      !source ||
      typeof source !== "object" ||
      typeof source.source_id !== "string" ||
      !/^SRC-[a-fA-F0-9]{16}$/.test(source.source_id) ||
      typeof source.document_id !== "string" ||
      typeof source.filename !== "string" ||
      typeof source.title !== "string" ||
      !Number.isInteger(source.page_number) ||
      source.page_number < 1 ||
      typeof source.similarity_score !== "number" ||
      !Number.isFinite(source.similarity_score) ||
      typeof source.text !== "string" ||
      typeof source.citation !== "string" ||
      typeof source.cited !== "boolean"
    ) {
      continue;
    }

    if (!unique.has(source.source_id)) {
      unique.set(source.source_id, source);
    }
  }

  return Array.from(unique.values());
}

export function numberCitations(
  content: string,
  sources: DocumentSource[]
): string {
  const references = new Map(
    sources.map((source, index) => [
      source.source_id,
      { number: index + 1, cited: source.cited },
    ])
  );

  return content.replace(
    /\[(SRC-[a-fA-F0-9]{16})\]/g,
    (_, sourceId: string) => {
      const reference = references.get(sourceId);

      return reference?.cited
        ? `[${reference.number}]`
        : "[Unverified citation]";
    }
  );
}

export function formatSourceExport(
  sources: DocumentSource[]
): string {
  if (!sources.length) return "";

  return [
    "### Document Sources",
    "",
    ...sources.map((source, index) =>
      [
        `**[${index + 1}] ${source.filename}**`,
        "",
        `- Page: ${source.page_number}`,
        `- Source ID: ${source.source_id}`,
        `- Cosine similarity: ${source.similarity_score.toFixed(4)}`,
        `- Status: ${source.cited ? "Cited" : "Retrieved only"}`,
        "",
        ...source.text.split("\n").map((line) => `> ${line}`),
        "",
      ].join("\n")
    ),
  ].join("\n");
}
