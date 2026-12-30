# Nexus

Portfolio analytics and financial research platform for evaluating investment portfolios, risk and tax-aware portfolio transitions.

## Features

- Portfolio valuation and risk analytics
- Mean-variance portfolio optimization
- Tax-aware partial portfolio transitions
- Transition cost and break-even analysis
- Historical backtesting and benchmark comparison
- Monte Carlo wealth simulation
- Custom and predefined market stress scenarios
- PDF document retrieval with page-level citations
- Conversational research assistant with financial tools

## Architecture

```text
React / TypeScript
        |
     FastAPI
        |
        |-- Financial engines
        |   |-- Risk analytics
        |   |-- Portfolio optimization
        |   |-- Portfolio transition
        |   |-- Backtesting
        |   `-- Simulation
        |
        |-- Research assistant
        |   |-- LangGraph
        |   |-- Gemini
        |   `-- Financial tool execution
        |
        `-- Document retrieval
            |-- PDF extraction
            |-- Local embeddings
            `-- ChromaDB
```

Financial calculations are implemented independently of the language model using NumPy, pandas and SciPy. The research assistant invokes these calculation engines rather than generating numerical results directly.

Portfolio transition optimization incorporates capital gains taxes, transaction fees, exit charges and turnover constraints.

## Financial Methodology

- Mean-variance optimization using constrained numerical optimization
- Equal-weight, minimum-variance, maximum-Sharpe and maximum-return strategies
- Transaction cost and capital gains tax modelling
- Budget-constrained partial portfolio transitions
- Historical return, volatility, Sharpe ratio, Sortino ratio and drawdown
- Benchmark comparison using alpha, beta, tracking error and information ratio
- Correlated Monte Carlo simulations with reproducible random seeds
- Historical and hypothetical portfolio risk analysis

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Pydantic |
| Financial computation | NumPy, pandas, SciPy |
| Market data | yfinance |
| AI orchestration | LangGraph, Gemini |
| Embeddings | all-MiniLM-L6-v2 |
| Vector storage | ChromaDB |
| PDF processing | PyMuPDF |
| Testing | pytest |

## Project Structure

```text
Nexus/
|-- src/                  Financial calculation engines
|-- backend/              REST API and validation schemas
|-- agent/                Research assistant and tools
|-- rag/                  Document retrieval pipeline
|-- frontend/             React application
|-- tests/                Automated validation suite
|-- main.py               Market data initialization
|-- requirements.txt
`-- .env.example
```

## Local Setup

Development environment: Python 3.13 and Node.js 22.

### Backend

Create a virtual environment:

```bash
python -m venv .venv
```

Activate on Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Activate on Linux or macOS:

```bash
source .venv/bin/activate
```

Install dependencies and initialize market data:

```bash
python -m pip install -r requirements.txt
python main.py
```

Copy `.env.example` to `.env` and configure your Gemini API key:

```env
GOOGLE_API_KEY=your_api_key
```

The API key is required for the research assistant. Core financial analytics do not depend on the language model.

Start the backend:

```bash
python -m uvicorn backend.app:app --port 8001
```

API documentation: http://127.0.0.1:8001/docs

### Frontend

Open a separate terminal:

```bash
cd frontend
npm ci
npm run dev
```

Application: http://localhost:5173

### Document Research

From the project root, generate the sample report:

```bash
python generate_sample_report.py
```

Upload the generated PDF through Document Research and query its contents using the research assistant.

The embedding model runs locally. Its initial download requires an internet connection. Relevant retrieved document excerpts may be sent to the configured language model when answering questions.

## Validation

Run the backend test suite:

```bash
python -m pytest tests/ -q
```

Build the frontend:

```bash
cd frontend
npm run build
```

Development validation recorded 361 passing automated backend tests.

Route-level lazy loading reduced the main minified JavaScript entry bundle from 1,254.46 KB to 337.13 KB. Individual dashboard modules and shared dependencies load separately.

## Limitations

- Historical performance does not guarantee future returns.
- Portfolio estimates depend on historical market data.
- Tax calculations use simplified and configurable assumptions.
- Monte Carlo probabilities depend on model assumptions.
- Document retrieval quality depends on PDF text extraction and semantic similarity.
- The application is intended for local research and educational use, not production trading or multi-user financial advisory services.

## Author

Pratham Gupta

Indian Institute of Technology Gandhinagar
