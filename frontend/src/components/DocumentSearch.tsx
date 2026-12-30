
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import {
  Search,
  FileText,
  Loader2,
  AlertCircle,
  SlidersHorizontal,
  Copy,
  Check,
  Database,
  Info,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react'

import {
  documentAPI,
  DOCUMENT_CONFIG,
  getAPIErrorMessage,
} from '../services/api'

import type {
  IndexedDocument,
  DocumentSearchResponse,
  RetrievedDocumentSource,
} from '../services/api'

interface DocumentSearchProps {
  documents: IndexedDocument[]
}

const suggestedQueries = [
  'What are the major financial risks?',
  'Summarize revenue and profitability growth.',
  'What are the future investment plans?',
  'What factors could affect company performance?',
]

function SourceCard({
  source,
  rank,
}: {
  source: RetrievedDocumentSource
  rank: number
}) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)

  const score = source.similarity_score

  async function copySource() {
    try {
      await navigator.clipboard.writeText(
        `${source.text}\n\nSource: ${source.citation}`
      )

      setCopied(true)
      setCopyError(false)
    } catch {
      setCopyError(true)
      setCopied(false)
    }
  }

  return (
    <article className="rounded-lg border border-border bg-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="shrink-0 rounded-lg bg-primary/10 p-3">
            <FileText
              size={20}
              className="text-primary"
            />
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-primary">
              Result {rank}
            </p>

            <h3
              className="mt-1 wrap-break-word text-sm font-semibold text-white"
              title={source.filename}
            >
              {source.filename}
            </h3>

            <p className="mt-1 text-xs text-muted">
              PDF Page {source.page_number}
              {' · '}
              Chunk {source.chunk_index + 1}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background px-3 py-2 text-right">
          <p className="text-xs text-muted">
            Similarity
          </p>

          <p className="mt-1 font-mono text-lg font-semibold text-primary">
            {score.toFixed(3)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-border bg-background/50 p-4">
        <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-slate-300">
          {source.text}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">
            Source reference
          </p>

          <p className="mt-1 wrap-break-word text-xs font-medium text-primary">
            {source.citation}
          </p>
        </div>

        <button
          type="button"
          onClick={copySource}
          className="
            flex items-center gap-2 rounded-lg
            border border-border px-3 py-2
            text-xs text-muted transition-colors
            hover:bg-surface hover:text-white
          "
        >
          {copied ? (
            <Check
              size={14}
              className="text-positive"
            />
          ) : (
            <Copy size={14} />
          )}

          {copied ? 'Copied' : 'Copy Excerpt'}
        </button>
      </div>

      {copyError && (
        <p
          role="alert"
          className="mt-2 text-xs text-negative"
        >
          Clipboard unavailable. Select and copy the
          excerpt manually.
        </p>
      )}

      <p className="mt-3 break-all font-mono text-xs text-muted">
        {source.source_id}
      </p>
    </article>
  )
}

export default function DocumentSearch({
  documents,
}: DocumentSearchProps) {
  const [query, setQuery] = useState('')

  const [documentId, setDocumentId] =
    useState('')

  const [topK, setTopK] = useState<number>(
    DOCUMENT_CONFIG.DEFAULT_TOP_K
  )

  const [minSimilarity, setMinSimilarity] =
    useState<number>(
      DOCUMENT_CONFIG.DEFAULT_MIN_SIMILARITY
    )

  const [showAdvanced, setShowAdvanced] =
    useState(false)

  const [loading, setLoading] = useState(false)

  const [error, setError] = useState('')

  const [result, setResult] =
    useState<DocumentSearchResponse | null>(null)

  const [elapsedTime, setElapsedTime] =
    useState<number | null>(null)

  const requestController =
    useRef<AbortController | null>(null)

  const busyRef = useRef(false)

  const activeDocumentId = documents.some(
    (document) => document.document_id === documentId
  )
    ? documentId
    : ''

  const availableDocumentIds = new Set(
    documents.map((document) => document.document_id)
  )

  const hasRemovedSources =
    result?.sources.some(
      (source) =>
        !availableDocumentIds.has(source.document_id)
    ) ?? false

  useEffect(() => {
    return () => {
      requestController.current?.abort()
    }
  }, [])

  async function runSearch(searchQuery: string) {
    const normalizedQuery = searchQuery.trim()

    if (busyRef.current) return

    setError('')

    if (!normalizedQuery) {
      setError('Please enter a search query.')
      return
    }

    if (documents.length === 0) {
      setError(
        'Upload at least one financial document before searching.'
      )
      return
    }

    if (
      normalizedQuery.length >
      DOCUMENT_CONFIG.MAX_QUERY_CHARACTERS
    ) {
      setError('The search query is too long.')
      return
    }

    const controller = new AbortController()

    requestController.current = controller
    busyRef.current = true

    setLoading(true)
    setResult(null)
    setElapsedTime(null)

    const startedAt = performance.now()

    try {
      const response =
        await documentAPI.searchDocuments(
          {
            query: normalizedQuery,
            top_k: topK,
            document_id: activeDocumentId || null,
            min_similarity: minSimilarity,
          },
          controller.signal
        )

      if (controller.signal.aborted) return

      setResult(response)

      setElapsedTime(
        (performance.now() - startedAt) / 1000
      )
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(
          getAPIErrorMessage(
            requestError,
            'Unable to search financial documents.'
          )
        )
      }
    } finally {
      if (requestController.current === controller) {
        requestController.current = null
        busyRef.current = false

        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    void runSearch(query)
  }

  function cancelSearch() {
    requestController.current?.abort()
    requestController.current = null

    busyRef.current = false
    setLoading(false)
    setError('')
  }

  function clearSearch() {
    cancelSearch()

    setQuery('')
    setResult(null)
    setElapsedTime(null)
    setError('')
  }

  function resetFilters() {
    setDocumentId('')
    setTopK(DOCUMENT_CONFIG.DEFAULT_TOP_K)
    setMinSimilarity(
      DOCUMENT_CONFIG.DEFAULT_MIN_SIMILARITY
    )
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-6 flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-3">
          <Search
            size={22}
            className="text-primary"
          />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-white">
            Semantic Search
          </h2>

          <p className="mt-1 text-sm text-muted">
            Retrieve relevant financial evidence using
            natural-language queries and vector similarity.
          </p>
        </div>
      </div>

      {documents.length === 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-lg border border-border bg-panel p-4">
          <Database
            size={18}
            className="mt-0.5 shrink-0 text-muted"
          />

          <div>
            <p className="text-sm font-medium text-white">
              Knowledge base is empty
            </p>

            <p className="mt-1 text-xs text-muted">
              Upload a financial PDF to enable semantic
              document retrieval.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor="document-search-query"
            className="mb-2 block text-sm font-medium text-white"
          >
            Research Query
          </label>

          <textarea
            id="document-search-query"
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="What are the company's major financial risks?"
            maxLength={
              DOCUMENT_CONFIG.MAX_QUERY_CHARACTERS
            }
            disabled={loading}
            rows={3}
            className="
              w-full resize-y rounded-lg border
              border-border bg-background p-4
              text-sm text-white outline-none
              transition-colors placeholder:text-muted
              focus:border-primary
              disabled:opacity-60
            "
          />

          <div className="mt-1 flex justify-end">
            <span className="text-xs text-muted">
              {query.length}/
              {DOCUMENT_CONFIG.MAX_QUERY_CHARACTERS}
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="document-search-filter"
            className="mb-2 block text-sm font-medium text-white"
          >
            Search Scope
          </label>

          <select
            id="document-search-filter"
            value={activeDocumentId}
            onChange={(event) =>
              setDocumentId(event.target.value)
            }
            disabled={loading}
            className="
              w-full rounded-lg border border-border
              bg-background px-4 py-3 text-sm
              text-white outline-none
              focus:border-primary
              disabled:opacity-60
            "
          >
            <option value="">
              All indexed documents
            </option>

            {documents.map((document) => (
              <option
                key={document.document_id}
                value={document.document_id}
              >
                {document.filename}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-border bg-panel">
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() =>
              setShowAdvanced((previous) => !previous)
            }
            className="flex w-full items-center justify-between p-4"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-white">
              <SlidersHorizontal
                size={17}
                className="text-primary"
              />
              Advanced Search Settings
            </span>

            {showAdvanced ? (
              <ChevronUp
                size={17}
                className="text-muted"
              />
            ) : (
              <ChevronDown
                size={17}
                className="text-muted"
              />
            )}
          </button>

          {showAdvanced && (
            <div className="space-y-5 border-t border-border p-4">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <label
                    htmlFor="document-top-k"
                    className="text-sm text-white"
                  >
                    Maximum Results
                  </label>

                  <span className="font-mono text-sm text-primary">
                    {topK}
                  </span>
                </div>

                <input
                  id="document-top-k"
                  type="range"
                  min={1}
                  max={DOCUMENT_CONFIG.MAX_TOP_K}
                  step={1}
                  value={topK}
                  disabled={loading}
                  onChange={(event) =>
                    setTopK(Number(event.target.value))
                  }
                  className="w-full accent-primary"
                />

                <div className="mt-1 flex justify-between text-xs text-muted">
                  <span>1 result</span>
                  <span>
                    {DOCUMENT_CONFIG.MAX_TOP_K} results
                  </span>
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <label
                    htmlFor="document-min-similarity"
                    className="text-sm text-white"
                  >
                    Minimum Similarity
                  </label>

                  <span className="font-mono text-sm text-primary">
                    {minSimilarity.toFixed(2)}
                  </span>
                </div>

                <input
                  id="document-min-similarity"
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={minSimilarity}
                  disabled={loading}
                  onChange={(event) =>
                    setMinSimilarity(
                      Number(event.target.value)
                    )
                  }
                  className="w-full accent-primary"
                />

                <div className="mt-1 flex justify-between text-xs text-muted">
                  <span>Broader retrieval</span>
                  <span>Stricter matching</span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Higher thresholds exclude less similar
                  passages but may also exclude useful
                  evidence.
                </p>
              </div>

              <button
                type="button"
                onClick={resetFilters}
                disabled={loading}
                className="text-xs font-medium text-primary hover:opacity-80 disabled:opacity-50"
              >
                Reset to Default Settings
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={
              loading ||
              !query.trim() ||
              documents.length === 0
            }
            className="
              flex flex-1 items-center justify-center
              gap-2 rounded-lg bg-primary px-5 py-3
              text-sm font-semibold text-background
              hover:opacity-90
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {loading ? (
              <Loader2
                size={17}
                className="animate-spin"
              />
            ) : (
              <Search size={17} />
            )}

            {loading
              ? 'Searching Documents...'
              : 'Search Documents'}
          </button>

          {loading ? (
            <button
              type="button"
              onClick={cancelSearch}
              className="rounded-lg border border-border px-4 py-3 text-sm text-muted hover:text-white"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={clearSearch}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-3 text-sm text-muted hover:text-white"
            >
              <X size={16} />
              Clear
            </button>
          )}
        </div>
      </form>

      {!result && !loading && (
        <div className="mt-5">
          <p className="mb-3 text-xs font-medium text-muted">
            Suggested Research Queries
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            {suggestedQueries.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={documents.length === 0}
                onClick={() => setQuery(suggestion)}
                className="
                  rounded-lg border border-border
                  bg-panel p-3 text-left text-xs
                  leading-relaxed text-muted
                  transition-colors
                  hover:border-primary/40
                  hover:text-white
                  disabled:opacity-50
                "
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-lg border border-negative/20 bg-negative/10 p-4"
        >
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0 text-negative"
          />

          <p className="flex-1 text-sm text-negative">
            {error}
          </p>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="text-muted hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading && (
        <div
          role="status"
          className="flex min-h-40 flex-col items-center justify-center gap-3"
        >
          <Loader2
            size={28}
            className="animate-spin text-primary"
          />

          <p className="text-sm text-muted">
            Generating query embedding and retrieving
            relevant passages...
          </p>
        </div>
      )}

      {result && (
        <div className="mt-6 border-t border-border pt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold text-white">
              Search Results
            </h3>

            {elapsedTime !== null && (
              <span className="text-xs text-muted">
                Request completed in{' '}
                {elapsedTime.toFixed(2)}s
              </span>
            )}
          </div>

          <div className="mb-5 rounded-lg border border-border bg-background/50 p-3">
            <p className="text-xs text-muted">
              Search query
            </p>

            <p className="mt-1 wrap-break-word text-sm text-white">
              {result.query}
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Sources Retrieved',
                value: result.source_count.toString(),
              },
              {
                label: 'Candidates Examined',
                value: result.candidate_count.toString(),
              },
              {
                label: 'Best Similarity',
                value:
                  result.best_similarity !== null
                    ? result.best_similarity.toFixed(3)
                    : 'N/A',
              },
              {
                label: 'Context Characters',
                value:
                  result.context_characters.toLocaleString(),
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className="rounded-lg border border-border bg-panel p-4"
              >
                <p className="text-xs text-muted">
                  {metric.label}
                </p>

                <p className="mt-2 text-xl font-semibold text-white">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          {hasRemovedSources && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-panel p-3">
              <AlertCircle
                size={17}
                className="mt-0.5 shrink-0 text-muted"
              />

              <p className="text-xs text-muted">
                The document library has changed since
                this search. Run the query again to
                retrieve current results.
              </p>
            </div>
          )}

          {result.sources.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <Search
                size={32}
                className="mx-auto mb-3 text-muted"
              />

              <h4 className="font-medium text-white">
                No relevant passages found
              </h4>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {result.message}
              </p>

              <p className="mt-3 text-xs text-muted">
                Try rephrasing the query, lowering the
                similarity threshold or searching all
                indexed documents.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {result.sources.map((source, index) => (
                <SourceCard
                  key={`${source.source_id}-${result.query}`}
                  source={source}
                  rank={index + 1}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex items-start gap-2 border-t border-border pt-4">
        <Info
          size={16}
          className="mt-0.5 shrink-0 text-muted"
        />

        <p className="text-xs leading-relaxed text-muted">
          Search uses locally generated sentence
          embeddings and cosine similarity. Similarity
          scores measure semantic closeness, not factual
          accuracy or probability of correctness.
          Retrieved excerpts should be verified against
          the original financial documents.
        </p>
      </div>
    </section>
  )
}
