
import { useEffect, useRef, useState } from 'react'
import {
  Files,
  FileText,
  Eye,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  CalendarDays,
  HardDrive,
  X,
} from 'lucide-react'

import {
  documentAPI,
  getAPIErrorMessage,
} from '../services/api'

import type {
  IndexedDocument,
  DocumentChunksResponse,
} from '../services/api'

interface DocumentLibraryProps {
  documents: IndexedDocument[]
  loading: boolean
  onRefresh: () => void
  onDocumentDeleted: () => void
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unknown date'
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function DocumentLibrary({
  documents,
  loading,
  onRefresh,
  onDocumentDeleted,
}: DocumentLibraryProps) {
  const [expandedId, setExpandedId] =
    useState<string | null>(null)

  const [documentDetails, setDocumentDetails] =
    useState<DocumentChunksResponse | null>(null)

  const [loadingDetails, setLoadingDetails] =
    useState(false)

  const [deleteTarget, setDeleteTarget] =
    useState<IndexedDocument | null>(null)

  const [deleting, setDeleting] = useState(false)

  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [notice, setNotice] = useState('')

  const [visibleChunks, setVisibleChunks] = useState(5)

  const detailsController =
    useRef<AbortController | null>(null)

  const deleteLock = useRef(false)

  useEffect(() => {
    return () => {
      detailsController.current?.abort()
    }
  }, [])

  function closeDetails() {
    detailsController.current?.abort()
    detailsController.current = null

    setExpandedId(null)
    setDocumentDetails(null)
    setLoadingDetails(false)
    setDetailError('')
    setVisibleChunks(5)
  }

  async function inspectDocument(
    document: IndexedDocument
  ) {
    if (expandedId === document.document_id) {
      closeDetails()
      return
    }

    detailsController.current?.abort()

    const controller = new AbortController()
    detailsController.current = controller

    setExpandedId(document.document_id)
    setDocumentDetails(null)
    setLoadingDetails(true)
    setDetailError('')
    setVisibleChunks(5)

    try {
      const response =
        await documentAPI.getDocumentChunks(
          document.document_id,
          controller.signal
        )

      if (!controller.signal.aborted) {
        setDocumentDetails(response)
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setDetailError(
          getAPIErrorMessage(
            requestError,
            'Unable to load document details.'
          )
        )
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingDetails(false)
      }
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteLock.current) {
      return
    }

    const target = deleteTarget

    deleteLock.current = true
    setDeleting(true)
    setError('')
    setNotice('')

    try {
      await documentAPI.deleteDocument(
        target.document_id
      )
    } catch (requestError) {
      setError(
        getAPIErrorMessage(
          requestError,
          'Unable to delete the document.'
        )
      )

      deleteLock.current = false
      setDeleting(false)
      return
    }

    if (expandedId === target.document_id) {
      closeDetails()
    }

    setDeleteTarget(null)
    setNotice(`${target.filename} was deleted.`)

    deleteLock.current = false
    setDeleting(false)

    onDocumentDeleted()
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-3">
            <Files
              size={22}
              className="text-primary"
            />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-white">
              Document Library
            </h2>

            <p className="mt-1 text-sm text-muted">
              Manage indexed financial documents.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || deleting}
          className="
            flex items-center gap-2 rounded-lg
            border border-border px-3 py-2
            text-sm text-muted transition-colors
            hover:bg-panel hover:text-white
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="
            mb-4 flex items-start gap-3 rounded-lg
            border border-negative/20
            bg-negative/10 p-4
          "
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

      {notice && (
        <div
          role="status"
          className="
            mb-4 flex items-start gap-3 rounded-lg
            border border-positive/20
            bg-positive/10 p-4
          "
        >
          <CheckCircle2
            size={18}
            className="mt-0.5 shrink-0 text-positive"
          />

          <p className="flex-1 text-sm text-positive">
            {notice}
          </p>

          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss notification"
            className="text-muted hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading && documents.length === 0 && (
        <div
          role="status"
          className="
            flex min-h-48 flex-col items-center
            justify-center gap-3
          "
        >
          <Loader2
            size={28}
            className="animate-spin text-primary"
          />

          <p className="text-sm text-muted">
            Loading document library...
          </p>
        </div>
      )}

      {!loading && documents.length === 0 && (
        <div className="
          flex min-h-48 flex-col items-center
          justify-center rounded-lg border
          border-dashed border-border p-6 text-center
        ">
          <Files
            size={36}
            className="mb-3 text-muted"
          />

          <h3 className="font-medium text-white">
            No indexed documents
          </h3>

          <p className="mt-2 max-w-sm text-sm text-muted">
            Upload a financial PDF to begin building
            your research knowledge base.
          </p>
        </div>
      )}

      {documents.length > 0 && (
        <>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted">
              {documents.length} indexed{' '}
              {documents.length === 1
                ? 'document'
                : 'documents'}
            </p>

            {loading && (
              <span className="text-xs text-primary">
                Refreshing...
              </span>
            )}
          </div>

          <div className="space-y-3">
            {documents.map((document) => {
              const isExpanded =
                expandedId === document.document_id

              const isDeleteTarget =
                deleteTarget?.document_id ===
                document.document_id

              return (
                <article
                  key={document.document_id}
                  className="
                    overflow-hidden rounded-lg
                    border border-border bg-panel
                  "
                >
                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 rounded-lg bg-primary/10 p-3">
                        <FileText
                          size={24}
                          className="text-primary"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3
                          title={document.filename}
                          className="
                            truncate text-sm
                            font-semibold text-white
                          "
                        >
                          {document.filename}
                        </h3>

                        {document.title &&
                          document.title !== document.filename && (
                            <p className="mt-1 wrap-break-word text-xs text-muted">
                              {document.title}
                            </p>
                          )}

                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            <FileText size={13} />
                            {document.total_pages} pages
                          </span>

                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            <Database size={13} />
                            {document.total_chunks} chunks
                          </span>

                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            <HardDrive size={13} />
                            {formatFileSize(
                              document.file_size_bytes
                            )}
                          </span>

                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            <CalendarDays size={13} />
                            {formatDate(
                              document.uploaded_at
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          title="Inspect document"
                          aria-label={`Inspect ${document.filename}`}
                          aria-expanded={isExpanded}
                          disabled={deleting}
                          onClick={() =>
                            inspectDocument(document)
                          }
                          className="
                            rounded-lg p-2 text-muted
                            transition-colors
                            hover:bg-primary/10
                            hover:text-primary
                            disabled:opacity-50
                          "
                        >
                          <Eye size={18} />
                        </button>

                        <button
                          type="button"
                          title="Delete document"
                          aria-label={`Delete ${document.filename}`}
                          disabled={deleting}
                          onClick={() => {
                            setError('')
                            setNotice('')
                            setDeleteTarget(document)
                          }}
                          className="
                            rounded-lg p-2 text-muted
                            transition-colors
                            hover:bg-negative/10
                            hover:text-negative
                            disabled:opacity-50
                          "
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <span
                        className={`
                          flex items-center gap-1.5
                          text-xs font-medium
                          ${
                            document.status === 'indexed'
                              ? 'text-positive'
                              : 'text-muted'
                          }
                        `}
                      >
                        {document.status === 'indexed' && (
                          <CheckCircle2 size={14} />
                        )}

                        {document.status === 'indexed'
                          ? 'Indexed'
                          : document.status}
                      </span>

                      <button
                        type="button"
                        disabled={deleting}
                        aria-expanded={isExpanded}
                        onClick={() =>
                          inspectDocument(document)
                        }
                        className="
                          flex items-center gap-1
                          text-xs font-medium text-primary
                          hover:opacity-80
                          disabled:opacity-50
                        "
                      >
                        {isExpanded
                          ? 'Hide details'
                          : 'View details'}

                        {isExpanded
                          ? <ChevronUp size={14} />
                          : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>

                  {isDeleteTarget && (
                    <div className="border-t border-negative/20 bg-negative/5 p-4">
                      <div className="flex items-start gap-3">
                        <AlertCircle
                          size={20}
                          className="mt-0.5 shrink-0 text-negative"
                        />

                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-semibold text-negative">
                            Delete this document?
                          </h4>

                          <p className="mt-2 text-sm leading-relaxed text-muted">
                            The stored PDF and its indexed
                            embeddings will be removed from
                            the knowledge base. Previous
                            NEXUS conversations may still
                            contain retrieved excerpts.
                          </p>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={confirmDelete}
                              className="
                                flex items-center gap-2
                                rounded-lg bg-negative
                                px-4 py-2 text-sm
                                font-medium text-white
                                hover:opacity-90
                                disabled:opacity-50
                              "
                            >
                              {deleting
                                ? <Loader2
                                    size={15}
                                    className="animate-spin"
                                  />
                                : <Trash2 size={15} />}

                              {deleting
                                ? 'Deleting...'
                                : 'Confirm Delete'}
                            </button>

                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() =>
                                setDeleteTarget(null)
                              }
                              className="
                                rounded-lg border
                                border-border px-4 py-2
                                text-sm text-muted
                                hover:text-white
                                disabled:opacity-50
                              "
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {isExpanded && (
                    <div className="border-t border-border bg-background/40 p-4">
                      {loadingDetails && (
                        <div
                          role="status"
                          className="flex items-center justify-center gap-2 py-8"
                        >
                          <Loader2
                            size={18}
                            className="animate-spin text-primary"
                          />

                          <p className="text-sm text-muted">
                            Loading extracted content...
                          </p>
                        </div>
                      )}

                      {detailError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 text-sm text-negative"
                        >
                          <AlertCircle
                            size={17}
                            className="shrink-0"
                          />
                          {detailError}
                        </div>
                      )}

                      {documentDetails && (
                        <div className="space-y-5">
                          <div>
                            <h4 className="mb-3 text-sm font-semibold text-white">
                              Document Metadata
                            </h4>

                            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                              {[
                                {
                                  label: 'Total Pages',
                                  value: documentDetails
                                    .document.total_pages,
                                },
                                {
                                  label: 'Extracted Pages',
                                  value: documentDetails
                                    .document.extracted_pages,
                                },
                                {
                                  label: 'Text Characters',
                                  value: documentDetails
                                    .document.total_characters,
                                },
                                {
                                  label: 'Indexed Chunks',
                                  value: documentDetails
                                    .chunk_count,
                                },
                              ].map((metric) => (
                                <div
                                  key={metric.label}
                                  className="
                                    rounded-lg border
                                    border-border
                                    bg-surface p-3
                                  "
                                >
                                  <p className="text-xs text-muted">
                                    {metric.label}
                                  </p>

                                  <p className="mt-2 text-lg font-semibold text-white">
                                    {metric.value.toLocaleString()}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-lg border border-border bg-surface p-4">
                            <h4 className="mb-3 text-sm font-semibold text-white">
                              Document Information
                            </h4>

                            <dl className="space-y-3 text-sm">
                              <div>
                                <dt className="text-xs text-muted">
                                  Title
                                </dt>
                                <dd className="mt-1 wrap-break-word text-white">
                                  {documentDetails.document.title ||
                                    'Not available'}
                                </dd>
                              </div>

                              <div>
                                <dt className="text-xs text-muted">
                                  Author
                                </dt>
                                <dd className="mt-1 text-white">
                                  {documentDetails.document.author ||
                                    'Not specified'}
                                </dd>
                              </div>

                              <div>
                                <dt className="text-xs text-muted">
                                  Document ID (SHA-256)
                                </dt>
                                <dd className="mt-1 break-all font-mono text-xs text-muted">
                                  {document.document_id}
                                </dd>
                              </div>
                            </dl>
                          </div>

                          <div>
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-sm font-semibold text-white">
                                Extracted Text Chunks
                              </h4>

                              <span className="text-xs text-muted">
                                Showing{' '}
                                {Math.min(
                                  visibleChunks,
                                  documentDetails.chunks.length
                                )}{' '}
                                of {documentDetails.chunks.length}
                              </span>
                            </div>

                            {documentDetails.chunks.length === 0 && (
                              <p className="text-sm text-muted">
                                No extracted chunks available.
                              </p>
                            )}

                            <div className="space-y-3">
                              {documentDetails.chunks
                                .slice(0, visibleChunks)
                                .map((chunk, index) => {
                                  const metadataPage =
                                    chunk.metadata?.page_number

                                  const pageNumber =
                                    chunk.page_number ??
                                    (
                                      typeof metadataPage === 'number'
                                        ? metadataPage
                                        : undefined
                                    )

                                  return (
                                    <div
                                      key={chunk.chunk_id}
                                      className="
                                        rounded-lg border
                                        border-border
                                        bg-surface p-4
                                      "
                                    >
                                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-primary">
                                          {pageNumber !== undefined
                                            ? `PDF Page ${pageNumber}`
                                            : 'Page unavailable'}
                                        </span>

                                        <span className="text-xs text-muted">
                                          Chunk {index + 1}
                                        </span>
                                      </div>

                                      <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-slate-300">
                                        {chunk.text}
                                      </p>
                                    </div>
                                  )
                                })}
                            </div>

                            {visibleChunks <
                              documentDetails.chunks.length && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVisibleChunks(
                                      (previous) => previous + 5
                                    )
                                  }
                                  className="
                                    mt-4 w-full rounded-lg
                                    border border-border
                                    px-4 py-2.5 text-sm
                                    font-medium text-primary
                                    hover:bg-primary/5
                                  "
                                >
                                  Load More Chunks
                                </button>
                              )}
                          </div>

                          <p className="text-xs leading-relaxed text-muted">
                            Extracted text is displayed as stored
                            in the vector index. PDF tables,
                            formatting and complex layouts may
                            not be reproduced accurately.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </>
      )}

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-xs leading-relaxed text-muted">
          Indexed documents are available for semantic
          search and NEXUS document retrieval. Document
          storage persists across backend restarts.
        </p>
      </div>
    </section>
  )
}
