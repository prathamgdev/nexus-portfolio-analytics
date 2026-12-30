
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  FileSearch,
  Files,
  FileText,
  Database,
  Network,
  RefreshCw,
  AlertCircle,
  ArrowRight,
  Loader2,
  CheckCircle2,
  HardDrive,
  Info,
  Shield,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import DocumentUpload from '../components/DocumentUpload'
import DocumentLibrary from '../components/DocumentLibrary'
import DocumentSearch from '../components/DocumentSearch'

import {
  documentAPI,
  DOCUMENT_CONFIG,
  getAPIErrorMessage,
} from '../services/api'

import type {
  IndexedDocument,
  DocumentStatistics,
} from '../services/api'

interface StatisticCardProps {
  label: string
  value: string
  description: string
  icon: LucideIcon
  loading: boolean
}

function StatisticCard({
  label,
  value,
  description,
  icon: Icon,
  loading,
}: StatisticCardProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">
          {label}
        </p>

        <div className="rounded-lg bg-primary/10 p-2.5">
          <Icon size={20} className="text-primary" />
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="h-8 w-24 animate-pulse rounded bg-panel" />
        ) : (
          <p className="text-3xl font-semibold tracking-tight text-white">
            {value}
          </p>
        )}
      </div>

      <p className="mt-2 text-xs leading-relaxed text-muted">
        {description}
      </p>
    </div>
  )
}

function formatStorage(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function DocumentIntelligence() {
  const [documents, setDocuments] =
    useState<IndexedDocument[]>([])

  const [statistics, setStatistics] =
    useState<DocumentStatistics | null>(null)

  const [loading, setLoading] = useState(true)
  const [initialized, setInitialized] = useState(false)

  const [error, setError] = useState('')

  const [lastUpdated, setLastUpdated] =
    useState<Date | null>(null)

  const requestController =
    useRef<AbortController | null>(null)

  const loadKnowledgeBase = useCallback(() => {
    requestController.current?.abort()

    const controller = new AbortController()
    requestController.current = controller

    return Promise.resolve()
      .then(() =>
        Promise.all([
          documentAPI.listDocuments(controller.signal),
          documentAPI.getStatistics(controller.signal),
        ])
      )
      .then(([libraryResponse, statisticsResponse]) => {
        if (controller.signal.aborted) return

        if (!Array.isArray(libraryResponse.documents)) {
          throw new Error(
            'The backend returned an invalid document list.'
          )
        }

        setDocuments(libraryResponse.documents)
        setStatistics(statisticsResponse)
        setLastUpdated(new Date())
        setInitialized(true)
      })
      .catch(requestError => {
        if (controller.signal.aborted) return

        setError(
          getAPIErrorMessage(
            requestError,
            'Unable to load the document knowledge base.'
          )
        )
      })
      .finally(() => {
        if (
          requestController.current === controller &&
          !controller.signal.aborted
        ) {
          setLoading(false)
          requestController.current = null
        }
      })
  }, [])

  const refreshKnowledgeBase = useCallback(() => {
    setLoading(true)
    setError('')
    return loadKnowledgeBase()
  }, [loadKnowledgeBase])

  useEffect(() => {
    void loadKnowledgeBase()

    return () => {
      requestController.current?.abort()
    }
  }, [loadKnowledgeBase])

  function handleRefresh() {
    void refreshKnowledgeBase()
  }

  const totalDocuments = documents.length

  const totalPages = documents.reduce(
    (sum, document) => sum + document.total_pages,
    0
  )

  const totalChunks = documents.reduce(
    (sum, document) => sum + document.total_chunks,
    0
  )

  const totalStorage = documents.reduce(
    (sum, document) => sum + document.file_size_bytes,
    0
  )

  const totalCharacters = documents.reduce(
    (sum, document) => sum + document.total_characters,
    0
  )

  const extractedPages = documents.reduce(
    (sum, document) => sum + document.extracted_pages,
    0
  )

  const extractionCoverage =
    totalPages > 0
      ? (extractedPages / totalPages) * 100
      : null

  const embeddingDimension =
    statistics?.embedding_dimension ??
    DOCUMENT_CONFIG.EMBEDDING_DIMENSION

  const embeddingModel =
    statistics?.embedding_model ??
    DOCUMENT_CONFIG.EMBEDDING_MODEL

  const maximumFileSize =
    statistics?.maximum_file_size_mb ??
    DOCUMENT_CONFIG.MAX_FILE_SIZE_MB

  const initialLoading = loading && !initialized

  const serviceStatus = loading
    ? 'Refreshing'
    : error
      ? 'Unavailable'
      : initialized
        ? 'Connected'
        : 'Not connected'

  function displayNumber(value: number): string {
    return initialized
      ? value.toLocaleString()
      : '—'
  }

  return (
    <div className="space-y-6">


      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="rounded-xl border border-primary/20 bg-primary/10 p-4">
            <FileSearch
              size={30}
              className="text-primary"
            />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              Document Intelligence
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Build a financial research knowledge base,
              retrieve relevant document evidence and
              connect qualitative research with quantitative
              portfolio analysis.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="
            flex items-center gap-2 rounded-lg
            border border-border bg-surface
            px-4 py-2.5 text-sm font-medium
            text-muted transition-colors
            hover:border-primary/40 hover:text-white
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh Knowledge Base
        </button>
      </header>


      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          {loading ? (
            <Loader2
              size={16}
              className="animate-spin text-primary"
            />
          ) : error ? (
            <AlertCircle
              size={16}
              className="text-negative"
            />
          ) : initialized ? (
            <CheckCircle2
              size={16}
              className="text-positive"
            />
          ) : (
            <Database
              size={16}
              className="text-muted"
            />
          )}

          <span className="text-sm text-muted">
            Knowledge Base:
          </span>

          <span
            className={`text-sm font-medium ${
              loading
                ? 'text-primary'
                : error
                  ? 'text-negative'
                  : initialized
                    ? 'text-positive'
                    : 'text-muted'
            }`}
          >
            {serviceStatus}
          </span>
        </div>

        {lastUpdated && (
          <p className="text-xs text-muted">
            Last refreshed:{' '}
            {lastUpdated.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </p>
        )}
      </div>


      {error && (
        <div
          role="alert"
          className="
            flex flex-wrap items-start gap-3
            rounded-xl border border-negative/20
            bg-negative/10 p-4
          "
        >
          <AlertCircle
            size={20}
            className="mt-0.5 shrink-0 text-negative"
          />

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-negative">
              Knowledge base unavailable
            </p>

            <p className="mt-1 text-sm text-muted">
              {error}
            </p>

            {initialized && (
              <p className="mt-2 text-xs text-muted">
                Showing the last successfully loaded
                document data. It may be outdated.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="
              rounded-lg border border-negative/30
              px-4 py-2 text-sm text-negative
              hover:bg-negative/10
              disabled:opacity-50
            "
          >
            Retry
          </button>
        </div>
      )}


      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatisticCard
          label="Indexed Documents"
          value={displayNumber(totalDocuments)}
          description="Financial PDFs in the knowledge base"
          icon={Files}
          loading={initialLoading}
        />

        <StatisticCard
          label="Processed Pages"
          value={displayNumber(extractedPages)}
          description={
            initialized
              ? `Text extracted from ${totalPages.toLocaleString()} total pages`
              : 'PDF text extraction'
          }
          icon={FileText}
          loading={initialLoading}
        />

        <StatisticCard
          label="Embedded Chunks"
          value={displayNumber(totalChunks)}
          description="Searchable document passages"
          icon={Database}
          loading={initialLoading}
        />

        <StatisticCard
          label="Embedding Dimensions"
          value={embeddingDimension.toString()}
          description={
            statistics?.embedding_dimension != null
              ? 'Backend embedding configuration'
              : 'Configured embedding dimension'
          }
          icon={Network}
          loading={false}
        />
      </div>


      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <DocumentUpload
            onUploadComplete={handleRefresh}
          />
        </div>

        <section className="rounded-xl border border-border bg-surface p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-3">
              <Database
                size={21}
                className="text-primary"
              />
            </div>

            <div>
              <h2 className="font-semibold text-white">
                Knowledge Base Overview
              </h2>

              <p className="mt-1 text-xs text-muted">
                Storage and retrieval configuration
              </p>
            </div>
          </div>

          <dl className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <dt className="flex items-center gap-2 text-sm text-muted">
                <HardDrive size={15} />
                PDF Storage
              </dt>

              <dd className="text-sm font-medium text-white">
                {initialized
                  ? formatStorage(totalStorage)
                  : '—'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <dt className="text-sm text-muted">
                Extracted Characters
              </dt>

              <dd className="text-sm font-medium text-white">
                {displayNumber(totalCharacters)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <dt className="text-sm text-muted">
                Page Coverage
              </dt>

              <dd className="text-sm font-medium text-white">
                {extractionCoverage === null
                  ? 'N/A'
                  : `${extractionCoverage.toFixed(1)}%`}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <dt className="text-sm text-muted">
                Vector Database
              </dt>

              <dd className="text-sm font-medium text-primary">
                ChromaDB
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <dt className="text-sm text-muted">
                Similarity Metric
              </dt>

              <dd className="text-sm font-medium text-white">
                Cosine
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <dt className="text-sm text-muted">
                Maximum PDF Size
              </dt>

              <dd className="text-sm font-medium text-white">
                {maximumFileSize} MB
              </dd>
            </div>

            <div>
              <dt className="text-xs text-muted">
                Embedding Model
              </dt>

              <dd className="mt-2 break-all rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed text-primary">
                {embeddingModel}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex items-start gap-2 rounded-lg border border-border bg-panel p-3">
            <Info
              size={15}
              className="mt-0.5 shrink-0 text-primary"
            />

            <p className="text-xs leading-relaxed text-muted">
              Embedding generation and semantic search
              run locally without requiring a language
              model API request.
            </p>
          </div>
        </section>
      </div>


      {initialized ? (
        <>
          <DocumentLibrary
            documents={documents}
            loading={loading}
            onRefresh={handleRefresh}
            onDocumentDeleted={handleRefresh}
          />

          <DocumentSearch
            documents={documents}
          />
        </>
      ) : loading ? (
        <div
          role="status"
          className="
            flex min-h-48 flex-col items-center
            justify-center gap-3 rounded-xl
            border border-border bg-surface
          "
        >
          <Loader2
            size={28}
            className="animate-spin text-primary"
          />

          <p className="text-sm text-muted">
            Connecting to the document knowledge base...
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface p-6 text-center">
          <Database
            size={30}
            className="mx-auto mb-3 text-muted"
          />

          <p className="text-sm text-muted">
            Document management and search will become
            available when the knowledge base connects.
          </p>
        </div>
      )}


      <section className="rounded-xl border border-primary/20 bg-surface p-6">
        <div className="flex flex-wrap items-center gap-5">
          <div className="rounded-xl bg-primary/10 p-4">
            <Network
              size={32}
              className="text-primary"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-white">
              Research with NEXUS
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Combine retrieved financial document
              evidence with portfolio optimization,
              risk analytics, historical backtesting
              and scenario analysis through the
              NEXUS research assistant.
            </p>
          </div>

          <Link
            to="/nexus"
            className="
              flex items-center justify-center gap-2
              rounded-lg bg-primary px-5 py-3
              text-sm font-semibold text-background
              transition-opacity hover:opacity-90
            "
          >
            Open NEXUS
            <ArrowRight size={17} />
          </Link>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            {
              title: 'Document Research',
              description:
                'Identify financial risks, growth drivers and management disclosures.',
            },
            {
              title: 'Hybrid Analysis',
              description:
                'Combine retrieved document evidence with quantitative financial tools.',
            },
            {
              title: 'Source Traceability',
              description:
                'Retrieve document names, page references and supporting excerpts.',
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="rounded-lg border border-border bg-panel p-4"
            >
              <h3 className="text-sm font-medium text-white">
                {feature.title}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>


      <footer className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4">
        <Shield
          size={19}
          className="mt-0.5 shrink-0 text-muted"
        />

        <div>
          <p className="text-sm font-medium text-white">
            Research and Data Limitations
          </p>

          <p className="mt-2 text-xs leading-relaxed text-muted">
            Document Intelligence is designed for financial
            research and educational analysis. Extracted PDF
            text may omit information contained in images,
            scanned pages or complex tables. Semantic
            similarity does not guarantee factual relevance.
            Verify important conclusions against original
            documents. Use only public or synthetic data,
            as retrieved excerpts may be shared with the
            configured language model provider.
          </p>
        </div>
      </footer>

    </div>
  )
}
