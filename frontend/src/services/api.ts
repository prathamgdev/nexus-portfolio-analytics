
import axios from 'axios'


const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    'http://127.0.0.1:8001',

  timeout: 120000,

  headers: {
    'Content-Type': 'application/json',
  },
})


export interface PortfolioRequest {
  weights: Record<string, number>
  risk_free_rate: number
}

export interface Holding {
  ticker: string
  market_value: number
  cost_basis: number
  holding_days: number
}


export type OptimizationStrategy =
  | 'equal_weight'
  | 'minimum_variance'
  | 'maximum_sharpe'
  | 'maximum_return'

export interface OptimizationRequest {
  strategy: OptimizationStrategy
  risk_free_rate: number
}

export interface OptimizationResponse {
  strategy: string
  weights: Record<string, number>

  report: {
    'Expected Return (%)': number
    'Volatility (%)': number
    'Sharpe Ratio': number
    'Allocation (%)': Record<string, number>
  }
}

export interface EfficientFrontierResponse {
  frontier: {
    Return: number
    Volatility: number
    Sharpe: number
  }[]
}


export interface TransitionRequest {
  holdings: Holding[]
  years: number
  risk_aversion: number
  max_turnover: number
  short_term_tax_rate: number
  long_term_tax_rate: number
  transaction_fee_rate: number
  exit_charge_rate: number
}

export interface TransitionStrategyResult {
  'Transition Fraction': number
  'Transition (%)': number
  'Expected Return (%)': number
  'Volatility (%)': number
  'Sharpe Ratio': number
  'Capital Gains Tax': number
  'Transaction Fees': number
  'Exit Charges': number
  'Transition Cost': number
  'Net Portfolio Value': number
  'Turnover (%)': number
  'Projected Wealth': number
  'Objective Score': number
  'Weights': Record<string, number>
}


export type BreakEvenStatus =
  | 'immediate'
  | 'within_horizon'
  | 'beyond_horizon'
  | 'unachievable'

export interface BreakEvenAnalysis {
  initial_value: number
  transition_cost: number
  transition_cost_pct: number
  net_portfolio_value: number
  current_return_pct: number
  proposed_return_pct: number
  return_spread_pct: number
  break_even_years: number | null
  break_even_months: number | null
  status: BreakEvenStatus
  within_horizon: boolean
  investment_horizon: number
  required_return_pct: number
  required_return_spread_pct: number
  return_margin_pct: number
  retain_terminal_wealth: number
  proposed_terminal_wealth: number
  wealth_advantage: number
  wealth_advantage_pct: number
}

export interface WealthProjectionPoint {
  month: number
  year: number
  retain_wealth: number
  optimal_wealth: number
  full_wealth: number
  optimal_advantage: number
  full_advantage: number
}

export interface BreakEvenResponse {
  initial_value: number
  investment_horizon: number
  retain_return_pct: number
  optimal_transition_pct: number
  optimal: BreakEvenAnalysis
  full: BreakEvenAnalysis
  wealth_projection: WealthProjectionPoint[]
  methodology: string
}


export interface TransitionResponse {
  optimal_strategy: TransitionStrategyResult
  retain_strategy: TransitionStrategyResult
  full_transition: TransitionStrategyResult
  all_strategies: TransitionStrategyResult[]
  break_even: BreakEvenResponse
}


export interface BenchmarkReport {
  'Benchmark': string
  'Initial Capital': number
  'Portfolio Final Value': number
  'Benchmark Final Value': number
  'Portfolio Total Return (%)': number
  'Benchmark Total Return (%)': number
  'Excess Return (%)': number
  'Portfolio Annualized Return (%)': number
  'Benchmark Annualized Return (%)': number
  'Annualized Return Difference (%)': number
  'Portfolio Volatility (%)': number
  'Benchmark Volatility (%)': number
  'Alpha (%)': number | null
  'Beta': number | null
  'Tracking Error (%)': number
  'Information Ratio': number | null
  'Correlation': number | null
  'Portfolio Maximum Drawdown (%)': number
  'Benchmark Maximum Drawdown (%)': number
  'Outperformance Rate (%)': number
  'Underperformance Rate (%)': number
  'Observations': number
}

export interface BenchmarkHistoryPoint {
  Date: string
  'Portfolio Value': number
  'Benchmark Value': number
  'Portfolio Daily Return': number
  'Benchmark Daily Return': number
  'Portfolio Cumulative Return': number
  'Benchmark Cumulative Return': number
  'Cumulative Excess Return': number
  'Active Daily Return': number
}

export interface BenchmarkResponse {
  report: BenchmarkReport
  history: BenchmarkHistoryPoint[]
}


export interface SimulationRequest {
  weights: Record<string, number>
  risk_free_rate: number
  initial_value: number
  goal: number
  years: number
  simulations: number
  transition_cost: number
}

export interface SimulationReport {
  'Mean Terminal Wealth': number
  'Median Terminal Wealth': number
  '5th Percentile Wealth': number
  '95th Percentile Wealth': number
  'Probability of Loss (%)': number
  'Probability of Reaching Goal (%)': number
  'Terminal VaR 95% ($)': number
  'Terminal Expected Shortfall ($)': number
}

export interface PercentilePoint {
  Year: number
  P5: number
  P25: number
  Median: number
  P75: number
  P95: number
}

export interface SimulationResponse {
  report: SimulationReport
  percentile_paths: PercentilePoint[]
}


export interface StressTestRequest {
  weights: Record<string, number>
  risk_free_rate: number
  portfolio_value: number
  include_presets: boolean
  custom_shocks?: Record<string, number> | null
}

export interface AssetStressContribution {
  ticker: string
  weight: number
  shock_pct: number
  market_value: number
  contribution_pct: number
  profit_loss: number
  post_shock_value: number
}

export interface StressScenarioResult {
  id: string
  name: string
  description: string
  portfolio_impact_pct: number
  profit_loss: number
  post_shock_value: number
  asset_contributions: AssetStressContribution[]
}

export interface StressTestResponse {
  portfolio_value: number
  scenario_count: number
  worst_scenario: StressScenarioResult
  best_scenario: StressScenarioResult
  scenarios: StressScenarioResult[]
  methodology: string
}


export const DOCUMENT_CONFIG = {
  MAX_FILE_SIZE_MB: 25,
  MAX_FILE_SIZE_BYTES: 25 * 1024 * 1024,
  MAX_QUERY_CHARACTERS: 2000,
  DEFAULT_TOP_K: 5,
  MAX_TOP_K: 15,
  DEFAULT_MIN_SIMILARITY: 0.25,
  EMBEDDING_DIMENSION: 384,
  EMBEDDING_MODEL:
    'sentence-transformers/all-MiniLM-L6-v2',
  SUPPORTED_FORMATS: ['PDF'],
} as const


export interface DocumentChunkStatistics {
  total_chunks: number
  total_characters: number
  total_tokens: number
  average_chunk_size: number
  average_tokens: number
  minimum_tokens: number
  maximum_tokens: number
  pages_covered: number
}


export interface IndexedDocument {
  document_id: string
  filename: string
  title: string
  author: string | null
  total_pages: number
  extracted_pages: number
  total_characters: number
  file_size_bytes: number
  total_chunks: number
  chunk_statistics: DocumentChunkStatistics
  uploaded_at: string
  status: string
}


export interface DocumentListResponse {
  document_count: number
  documents: IndexedDocument[]
}


// The route delegates its response to the document manager.
// response envelope is verified.

export type DocumentUploadResponse = Record<string, unknown>


export interface DocumentStatistics {
  registered_documents: number
  total_pages: number
  total_file_size_bytes: number
  total_extracted_characters: number
  maximum_file_size_mb: number
  supported_formats: string[]
  ocr_supported: boolean
  local_embeddings: boolean

  total_chunks?: number
  total_documents?: number
  embedding_dimension?: number
  embedding_model?: string
  collection_name?: string

  [key: string]: unknown
}


export interface DocumentChunk {
  chunk_id: string
  document_id?: string
  filename?: string
  title?: string
  page_number?: number
  chunk_index?: number
  text: string
  character_count?: number
  token_count?: number
  metadata?: Record<string, unknown>
}


export interface DocumentChunksResponse {
  document: IndexedDocument
  chunk_count: number
  chunks: DocumentChunk[]
}


export interface DocumentSearchRequest {
  query: string
  top_k?: number
  document_id?: string | null
  min_similarity?: number
}


export interface RetrievedDocumentSource {
  source_id: string
  chunk_id: string
  document_id: string
  filename: string
  title: string
  page_number: number
  chunk_index: number
  similarity_score: number
  text: string
  citation: string
}


export type DocumentSearchStatus =
  | 'success'
  | 'no_results'

export interface DocumentSearchResponse {
  status: DocumentSearchStatus
  query: string
  document_id: string | null
  requested_top_k: number
  minimum_similarity: number
  candidate_count: number
  source_count: number
  best_similarity: number | null
  context_characters: number
  sources: RetrievedDocumentSource[]
  context: string
  message: string
}


export type DocumentDeleteResponse = Record<string, unknown>


export interface DocumentUploadProgress {
  loaded: number
  total: number | null
  percentage: number | null
}

export interface DocumentUploadOptions {
  onProgress?: (
    progress: DocumentUploadProgress
  ) => void

  signal?: AbortSignal
}


export interface ChatRequest {
  question: string
  session_id?: string | null
}

export interface ToolExecution {
  tool_name: string
  tool_call_id: string
  status: 'success' | 'error'
}


export interface DocumentSource {
  source_id: string
  document_id: string
  filename: string
  title: string
  page_number: number
  similarity_score: number
  text: string
  citation: string
  cited: boolean
}

export interface ChatResponse {
  answer: string
  session_id: string
  tools_used: ToolExecution[]
  sources: DocumentSource[]
}

export interface ChatResetRequest {
  session_id: string
}

export interface ChatResetResponse {
  status: string
  session_id: string
}


export function getAPIErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred.'
): string {

  if (axios.isCancel(error)) {
    return 'Request cancelled.'
  }

  if (axios.isAxiosError(error)) {

    const detail: unknown =
      error.response?.data?.detail

    if (
      typeof detail === 'string' &&
      detail.trim()
    ) {
      return detail
    }

    if (Array.isArray(detail)) {

      const messages = detail
        .map((item: unknown) => {

          if (
            typeof item === 'object' &&
            item !== null &&
            'msg' in item &&
            typeof item.msg === 'string'
          ) {
            return item.msg
          }

          return ''
        })
        .filter(Boolean)

      if (messages.length > 0) {
        return messages.join('; ')
      }
    }

    if (
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT'
    ) {
      return (
        'The request timed out. ' +
        'Please check the backend and try again.'
      )
    }

    if (!error.response) {
      return (
        'Unable to connect to the Nexus backend. ' +
        'Make sure the backend server is running.'
      )
    }

    switch (error.response.status) {

      case 400:
        return 'Invalid request.'

      case 404:
        return 'The requested resource was not found.'

      case 413:
        return 'The uploaded file exceeds the size limit.'

      case 422:
        return 'Please check the supplied input values.'

      case 429:
        return 'Too many requests. Please try again later.'

      case 503:
        return 'The requested service is temporarily unavailable.'

      default:
        return fallback
    }
  }

  if (
    error instanceof Error &&
    error.message.trim()
  ) {
    return error.message
  }

  return fallback
}


export function validateDocumentFile(
  file: File
): string | null {

  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return 'Only PDF documents are supported.'
  }

  if (file.size === 0) {
    return 'The selected PDF is empty.'
  }

  if (
    file.size > DOCUMENT_CONFIG.MAX_FILE_SIZE_BYTES
  ) {
    return (
      `PDF exceeds the ` +
      `${DOCUMENT_CONFIG.MAX_FILE_SIZE_MB} MB limit.`
    )
  }

  return null
}

function validateDocumentId(
  documentId: string
): string {

  const normalizedId = documentId.trim()

  if (!/^[a-f0-9]{64}$/.test(normalizedId)) {
    throw new Error('Invalid document identifier.')
  }

  return normalizedId
}


export const financialAPI = {


  health: async () => {

    const response = await api.get('/health')

    return response.data
  },


  getAssets: async () => {

    const response = await api.get('/api/assets')

    return response.data
  },


  analyzePortfolio: async (
    request: PortfolioRequest
  ) => {

    const response = await api.post(
      '/api/analytics',
      request
    )

    return response.data
  },


  optimizePortfolio: async (
    request: OptimizationRequest
  ): Promise<OptimizationResponse> => {

    const response =
      await api.post<OptimizationResponse>(
        '/api/optimize',
        request
      )

    return response.data
  },


  getEfficientFrontier: async ():
    Promise<EfficientFrontierResponse> => {

    const response =
      await api.get<EfficientFrontierResponse>(
        '/api/efficient-frontier'
      )

    return response.data
  },


  analyzeTransition: async (
    request: TransitionRequest
  ): Promise<TransitionResponse> => {

    const response =
      await api.post<TransitionResponse>(
        '/api/transition',
        request
      )

    return response.data
  },


  backtestPortfolio: async (
    request: PortfolioRequest
  ) => {

    const response = await api.post(
      '/api/backtest',
      request
    )

    return response.data
  },


  simulatePortfolio: async (
    request: SimulationRequest
  ): Promise<SimulationResponse> => {

    const response =
      await api.post<SimulationResponse>(
        '/api/simulate',
        request
      )

    return response.data
  },


  stressTest: async (
    request: StressTestRequest
  ): Promise<StressTestResponse> => {

    const response =
      await api.post<StressTestResponse>(
        '/api/stress-test',
        request
      )

    return response.data
  },


  async chat(
    question: string,
    sessionId?: string | null
  ): Promise<ChatResponse> {

    const request: ChatRequest = {
      question,
      session_id: sessionId ?? null,
    }

    const response =
      await api.post<ChatResponse>(
        '/api/chat',
        request
      )

    return {
      ...response.data,

      sources: Array.isArray(response.data.sources)
        ? response.data.sources
        : [],
    }
  },


  async resetChat(
    sessionId: string
  ): Promise<ChatResetResponse> {

    const request: ChatResetRequest = {
      session_id: sessionId,
    }

    const response =
      await api.post<ChatResetResponse>(
        '/api/chat/reset',
        request
      )

    return response.data
  },
}


export const documentAPI = {


  async uploadDocument(
    file: File,
    options: DocumentUploadOptions = {}
  ): Promise<DocumentUploadResponse> {

    const validationError =
      validateDocumentFile(file)

    if (validationError) {
      throw new Error(validationError)
    }

    const formData = new FormData()

    formData.append(
      'file',
      file,
      file.name
    )

    const response =
      await api.post<DocumentUploadResponse>(
        '/api/documents/upload',
        formData,
        {
          // Override the shared JSON content type.
          // multipart boundary automatically.

          headers: {
            'Content-Type': undefined,
          },

          // processing and embedding generation.

          timeout: 300000,

          signal: options.signal,

          onUploadProgress: (event) => {

            const total =
              typeof event.total === 'number' &&
              event.total > 0
                ? event.total
                : null

            const percentage =
              total !== null
                ? Math.min(
                    100,
                    Math.round(
                      (event.loaded / total) * 100
                    )
                  )
                : null

            options.onProgress?.({
              loaded: event.loaded,
              total,
              percentage,
            })
          },
        }
      )

    return response.data
  },


  async listDocuments(
    signal?: AbortSignal
  ): Promise<DocumentListResponse> {

    const response =
      await api.get<DocumentListResponse>(
        '/api/documents',
        { signal }
      )

    return response.data
  },


  async getStatistics(
    signal?: AbortSignal
  ): Promise<DocumentStatistics> {

    const response =
      await api.get<DocumentStatistics>(
        '/api/documents/stats',
        { signal }
      )

    return response.data
  },


  async getDocument(
    documentId: string,
    signal?: AbortSignal
  ): Promise<IndexedDocument> {

    const id = validateDocumentId(documentId)

    const response =
      await api.get<IndexedDocument>(
        `/api/documents/${id}`,
        { signal }
      )

    return response.data
  },


  async getDocumentChunks(
    documentId: string,
    signal?: AbortSignal
  ): Promise<DocumentChunksResponse> {

    const id = validateDocumentId(documentId)

    const response =
      await api.get<DocumentChunksResponse>(
        `/api/documents/${id}/chunks`,
        { signal }
      )

    return response.data
  },


  async searchDocuments(
    request: DocumentSearchRequest,
    signal?: AbortSignal
  ): Promise<DocumentSearchResponse> {

    const query = request.query.trim()

    if (!query) {
      throw new Error(
        'Please enter a search query.'
      )
    }

    if (
      query.length >
      DOCUMENT_CONFIG.MAX_QUERY_CHARACTERS
    ) {
      throw new Error(
        `Search query cannot exceed ` +
        `${DOCUMENT_CONFIG.MAX_QUERY_CHARACTERS} characters.`
      )
    }

    const topK =
      request.top_k ??
      DOCUMENT_CONFIG.DEFAULT_TOP_K

    if (
      !Number.isInteger(topK) ||
      topK < 1 ||
      topK > DOCUMENT_CONFIG.MAX_TOP_K
    ) {
      throw new Error(
        `Number of results must be between 1 and ` +
        `${DOCUMENT_CONFIG.MAX_TOP_K}.`
      )
    }

    const minSimilarity =
      request.min_similarity ??
      DOCUMENT_CONFIG.DEFAULT_MIN_SIMILARITY

    if (
      !Number.isFinite(minSimilarity) ||
      minSimilarity < -1 ||
      minSimilarity > 1
    ) {
      throw new Error(
        'Minimum similarity must be between -1 and 1.'
      )
    }

    const documentId =
      request.document_id == null
        ? null
        : validateDocumentId(request.document_id)

    const payload: DocumentSearchRequest = {
      query,
      top_k: topK,
      document_id: documentId,
      min_similarity: minSimilarity,
    }

    const response =
      await api.post<DocumentSearchResponse>(
        '/api/documents/search',
        payload,
        { signal }
      )

    return response.data
  },


  async deleteDocument(
    documentId: string
  ): Promise<DocumentDeleteResponse> {

    const id = validateDocumentId(documentId)

    const response =
      await api.delete<DocumentDeleteResponse>(
        `/api/documents/${id}`
      )

    return response.data
  },
}


export const optimizationAPI = {

  async optimize(
    strategy: OptimizationStrategy,
    riskFreeRate: number
  ): Promise<OptimizationResponse> {

    return financialAPI.optimizePortfolio({
      strategy,
      risk_free_rate: riskFreeRate,
    })
  },

  async getEfficientFrontier():
    Promise<EfficientFrontierResponse> {

    return financialAPI.getEfficientFrontier()
  },
}


export const transitionAPI = {

  async analyzeTransition(
    request: TransitionRequest
  ): Promise<TransitionResponse> {

    return financialAPI.analyzeTransition(request)
  },
}


export default api
