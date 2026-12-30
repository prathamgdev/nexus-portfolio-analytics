
import { useRef, useState } from 'react'
import type { DragEvent, ChangeEvent } from 'react'

import {
  CloudUpload,
  FileText,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Shield,
} from 'lucide-react'

import {
  documentAPI,
  DOCUMENT_CONFIG,
  validateDocumentFile,
  getAPIErrorMessage,
} from '../services/api'

interface DocumentUploadProps {
  onUploadComplete: () => void
}

type UploadStatus =
  | 'idle'
  | 'ready'
  | 'uploading'
  | 'processing'
  | 'success'
  | 'error'

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function DocumentUpload({
  onUploadComplete,
}: DocumentUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null)

  const [isDragging, setIsDragging] = useState(false)

  const [status, setStatus] =
    useState<UploadStatus>('idle')

  const [progress, setProgress] =
    useState<number | null>(null)

  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const isBusy =
    status === 'uploading' || status === 'processing'

  function selectFile(file: File) {
    if (busyRef.current) return

    setError('')
    setSuccessMessage('')
    setProgress(null)

    const validationError = validateDocumentFile(file)

    if (validationError) {
      setSelectedFile(null)
      setStatus('error')
      setError(validationError)
      return
    }

    setSelectedFile(file)
    setStatus('ready')
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]

    if (file) {
      selectFile(file)
    }

    event.target.value = ''
  }

  function handleDragOver(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault()

    if (!busyRef.current) {
      setIsDragging(true)
    }
  }

  function handleDragLeave(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault()
    setIsDragging(false)

    if (busyRef.current) return

    const files = event.dataTransfer.files

    if (files.length > 1) {
      setSelectedFile(null)
      setStatus('error')
      setSuccessMessage('')
      setProgress(null)
      setError('Please upload one PDF at a time.')
      return
    }

    const file = files[0]

    if (file) {
      selectFile(file)
    }
  }

  function clearSelection() {
    if (busyRef.current) return

    setSelectedFile(null)
    setProgress(null)
    setStatus('idle')
    setError('')
    setSuccessMessage('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleUpload() {
    if (!selectedFile || busyRef.current) return

    const file = selectedFile

    busyRef.current = true

    setStatus('uploading')
    setProgress(null)
    setError('')
    setSuccessMessage('')

    try {
      await documentAPI.uploadDocument(file, {
        onProgress: ({ percentage }) => {
          setProgress(percentage)

          if (percentage === 100) {
            setStatus('processing')
          }
        },
      })
    } catch (uploadError) {
      setStatus('error')

      setError(
        getAPIErrorMessage(
          uploadError,
          'Unable to upload the document.'
        )
      )

      busyRef.current = false
      return
    }

    setStatus('success')
    setProgress(100)
    setSuccessMessage(
      `${file.name} is available in the document library.`
    )
    setSelectedFile(null)

    busyRef.current = false

    onUploadComplete()
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-6">

      <div className="mb-6 flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-3">
          <CloudUpload
            size={22}
            className="text-primary"
          />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-white">
            Upload Financial Documents
          </h2>

          <p className="mt-1 text-sm text-muted">
            Add annual reports, investment policies and
            financial research to your knowledge base.
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        disabled={isBusy}
        className="hidden"
        aria-label="Select PDF document"
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          flex min-h-56 flex-col items-center
          justify-center rounded-xl border-2
          border-dashed p-8 text-center
          transition-colors
          ${
            isDragging
              ? 'border-primary bg-primary/10'
              : 'border-border bg-background/50'
          }
          ${isBusy ? 'opacity-60' : ''}
        `}
      >
        <div className="mb-4 rounded-full bg-primary/10 p-4">
          <CloudUpload
            size={34}
            className="text-primary"
          />
        </div>

        <h3 className="font-medium text-white">
          Drag and drop your PDF here
        </h3>

        <p className="mt-2 text-sm text-muted">
          or select a document from your computer
        </p>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => fileInputRef.current?.click()}
          className="
            mt-5 flex items-center gap-2
            rounded-lg bg-primary px-5 py-2.5
            text-sm font-semibold text-background
            transition-opacity hover:opacity-90
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <Upload size={16} />
          Browse Files
        </button>

        <p className="mt-4 text-xs text-muted">
          PDF only · Maximum{' '}
          {DOCUMENT_CONFIG.MAX_FILE_SIZE_MB} MB
        </p>
      </div>

      {selectedFile && (
        <div className="mt-4 rounded-lg border border-border bg-panel p-4">

          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-3">
              <FileText
                size={22}
                className="text-primary"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p
                className="truncate text-sm font-medium text-white"
                title={selectedFile.name}
              >
                {selectedFile.name}
              </p>

              <p className="mt-1 text-xs text-muted">
                {formatFileSize(selectedFile.size)}
                {' · PDF Document'}
              </p>
            </div>

            {!isBusy && (
              <button
                type="button"
                onClick={clearSelection}
                aria-label="Remove selected file"
                className="
                  rounded-md p-2 text-muted
                  transition-colors hover:bg-surface
                  hover:text-white
                "
              >
                <X size={18} />
              </button>
            )}
          </div>

          {isBusy && (
            <div
              className="mt-5"
              role="status"
              aria-live="polite"
            >
              <div className="mb-2 flex items-center justify-between">

                <div className="flex items-center gap-2">
                  <Loader2
                    size={15}
                    className="animate-spin text-primary"
                  />

                  <span className="text-sm text-primary">
                    {status === 'processing'
                      ? 'Processing and indexing document...'
                      : 'Uploading document...'}
                  </span>
                </div>

                {progress !== null && (
                  <span className="text-xs text-muted">
                    {progress}% transferred
                  </span>
                )}
              </div>

              <div
                className="h-2 overflow-hidden rounded-full bg-background"
                role="progressbar"
                aria-label="File transfer progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress ?? undefined}
              >
                <div
                  className={`
                    h-full rounded-full bg-primary
                    transition-all duration-300
                    ${progress === null ? 'animate-pulse' : ''}
                  `}
                  style={{
                    width:
                      progress === null
                        ? '30%'
                        : `${progress}%`,
                  }}
                />
              </div>

              {status === 'processing' && (
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Extracting PDF text, creating document
                  chunks and generating vector embeddings.
                  Larger documents may take longer.
                </p>
              )}
            </div>
          )}

          {!isBusy && (
            <button
              type="button"
              onClick={handleUpload}
              className="
                mt-4 flex w-full items-center
                justify-center gap-2 rounded-lg
                bg-primary px-4 py-3 text-sm
                font-semibold text-background
                transition-opacity hover:opacity-90
              "
            >
              <Upload size={17} />

              {status === 'error'
                ? 'Retry Upload'
                : 'Upload & Index Document'}
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="
            mt-4 flex items-start gap-3
            rounded-lg border border-negative/20
            bg-negative/10 p-4
          "
        >
          <AlertCircle
            size={19}
            className="mt-0.5 shrink-0 text-negative"
          />

          <div className="flex-1">
            <p className="text-sm font-medium text-negative">
              Upload unsuccessful
            </p>

            <p className="mt-1 text-sm text-muted">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError('')
              setStatus(selectedFile ? 'ready' : 'idle')
            }}
            aria-label="Dismiss error"
            className="text-muted hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {status === 'success' && successMessage && (
        <div
          role="status"
          className="
            mt-4 flex items-start gap-3
            rounded-lg border border-positive/20
            bg-positive/10 p-4
          "
        >
          <CheckCircle2
            size={20}
            className="mt-0.5 shrink-0 text-positive"
          />

          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-positive">
              Document ready
            </p>

            <p className="mt-1 wrap-break-word text-sm text-muted">
              {successMessage}
            </p>
          </div>

          <button
            type="button"
            onClick={clearSelection}
            aria-label="Dismiss success message"
            className="text-muted hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="mt-5 flex items-start gap-2 border-t border-border pt-4">
        <Shield
          size={16}
          className="mt-0.5 shrink-0 text-muted"
        />

        <p className="text-xs leading-relaxed text-muted">
          Document extraction and embedding generation
          run locally on the backend. Relevant excerpts
          may be sent to the configured AI provider
          when using NEXUS. Upload only public or
          synthetic financial documents. Scanned PDFs
          requiring OCR are not currently supported.
        </p>
      </div>

    </section>
  )
}
