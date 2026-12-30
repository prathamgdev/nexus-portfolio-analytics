import { useEffect, useRef, useState } from "react";

import {
  Network,
  Send,
  Plus,
  Download,
  Wallet,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Info,
  Shield,
  Sparkles,
  ChevronDown,
  Brain,
  Wrench,
  CheckCircle2,
} from "lucide-react";

import ChatMessage from "../components/ChatMessage";
import { getToolLabel } from "../utils/toolLabels";

import type {
  Message,
} from "../components/ChatMessage";

import SuggestedPrompts from "../components/SuggestedPrompts";
import {
  validateSources,
  numberCitations,
  formatSourceExport,
} from "../utils/documentCitations";

import {
  usePortfolio,
} from "../context/PortfolioContext";

import {
  financialAPI,
} from "../services/api";

import type {
  ToolExecution,
  DocumentSource,
} from "../services/api";

interface FailedRequest {
  question: string;
  payload: string;
  sessionId: string;
}

const currency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);

function createMessage(
  role: Message["role"],
  content: string,
  tools: ToolExecution[] = [],
  sources: DocumentSource[] = []
): Message {

  return {
    id: crypto.randomUUID(),
    role,
    content,
    timestamp: new Date().toISOString(),
    tools,
    sources,
  };

}

function validateTools(
  tools: unknown
): ToolExecution[] {

  if (!Array.isArray(tools)) {
    return [];
  }

  return tools.filter(
    (tool): tool is ToolExecution =>
      tool !== null &&
      typeof tool === "object" &&
      typeof tool.tool_name === "string" &&
      typeof tool.tool_call_id === "string" &&
      (
        tool.status === "success" ||
        tool.status === "error"
      )
  );

}

export default function Nexus() {

  const {
    holdings,
    weights,
    portfolioValue,
    totalCostBasis,
    unrealizedGain,
    riskFreeRate,
  } = usePortfolio();

  const [messages, setMessages] =
    useState<Message[]>([]);

  const [input, setInput] = useState("");

  const [loading, setLoading] = useState(false);

  const [resetting, setResetting] =
    useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [sessionId, setSessionId] =
    useState<string | null>(null);

  const [failedRequest, setFailedRequest] =
    useState<FailedRequest | null>(null);

  const [includePortfolio, setIncludePortfolio] =
    useState(false);

  const [showPortfolio, setShowPortfolio] =
    useState(false);

  const chatEndRef =
    useRef<HTMLDivElement>(null);

  const inputRef =
    useRef<HTMLTextAreaElement>(null);

  const requestId = useRef(0);

  const busyRef = useRef(false);

  const sessionRef =
    useRef<string | null>(null);

  const isBusy = loading || resetting;

  const allTools = messages.flatMap(
    (message) => message.tools ?? []
  );

  const successfulTools = allTools.filter(
    (tool) => tool.status === "success"
  ).length;

  const failedTools = allTools.filter(
    (tool) => tool.status === "error"
  ).length;

  useEffect(() => {

    chatEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });

  }, [messages, loading, error]);

  useEffect(() => {

    return () => {
      requestId.current += 1;
      busyRef.current = false;
    };

  }, []);

  const buildQuestion = (question: string) => {

    if (!includePortfolio) {
      return question;
    }

    const context = {
      currency: "USD",
      portfolio_value: portfolioValue,
      total_cost_basis: totalCostBasis,
      unrealized_gain: unrealizedGain,
      risk_free_rate: riskFreeRate,
      weights,
      holdings: holdings.map((holding) => ({
        ticker: holding.ticker,
        market_value: holding.market_value,
        cost_basis: holding.cost_basis,
        holding_days: holding.holding_days,
      })),
    };

    return `
ACTIVE PORTFOLIO CONTEXT:

${JSON.stringify(context, null, 2)}

USER QUESTION:

${question}

Use the active portfolio context when relevant.

Portfolio weights and risk-free rates are decimals.

Use financial tools for numerical calculations.

Do not invent financial metrics or missing assumptions.

If the question refers to a previously optimized
portfolio, distinguish that portfolio from the
current active holdings.

Ask for clarification when the reference is ambiguous.

Clearly distinguish historical performance,
model estimates and future projections.

Format the answer using Markdown.
Explain important assumptions and limitations.
`.trim();

  };

  const executeRequest = async (
    question: string,
    payload: string,
    conversationId: string
  ) => {

    if (busyRef.current) return;

    busyRef.current = true;

    const currentRequest = ++requestId.current;

    setLoading(true);
    setError("");
    setNotice("");
    setFailedRequest(null);

    try {

      const response = await financialAPI.chat(
        payload,
        conversationId
      );

      if (currentRequest !== requestId.current) {
        return;
      }

      if (
        typeof response?.answer !== "string" ||
        !response.answer.trim()
      ) {

        throw new Error(
          "NEXUS returned an invalid response."
        );

      }

      if (
        typeof response.session_id !== "string" ||
        response.session_id !== conversationId
      ) {

        throw new Error(
          "NEXUS returned an unexpected session ID."
        );

      }

      const tools = validateTools(
        response.tools_used
      );

      sessionRef.current = response.session_id;

      setSessionId(response.session_id);

      const assistantMessage = createMessage(
        "assistant",
        response.answer,
        tools,
        validateSources(response.sources)
      );

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);

    } catch (err: unknown) {

      if (currentRequest !== requestId.current) {
        return;
      }

      const detail =
        err instanceof Error
          ? err.message
          : "Unknown request error";

      setError(
        `NEXUS could not complete your request. ${detail}`
      );

      setFailedRequest({
        question,
        payload,
        sessionId: conversationId,
      });

    } finally {

      if (currentRequest === requestId.current) {

        busyRef.current = false;

        setLoading(false);

      }

    }

  };

  const sendMessage = async (
    customQuestion?: string
  ) => {

    const question = (
      customQuestion ?? input
    ).trim();

    if (!question || busyRef.current) {
      return;
    }

    if (failedRequest) {

      setError(
        "Resolve the failed request by retrying it " +
        "or starting a new chat."
      );

      return;

    }

    if (question.length > 4000) {

      setError(
        "Please keep your question under 4,000 characters."
      );

      return;

    }

    const payload = buildQuestion(question);

    if (payload.length > 16000) {

      setError(
        "The combined question and portfolio context " +
        "exceed the backend request limit."
      );

      return;

    }

    const conversationId =
      sessionRef.current ?? crypto.randomUUID();

    sessionRef.current = conversationId;

    setSessionId(conversationId);

    setMessages((previous) => [
      ...previous,
      createMessage("user", question),
    ]);

    setInput("");

    await executeRequest(
      question,
      payload,
      conversationId
    );

  };

  const retryRequest = async () => {

    if (!failedRequest || busyRef.current) {
      return;
    }

    await executeRequest(
      failedRequest.question,
      failedRequest.payload,
      failedRequest.sessionId
    );

  };

  const newConversation = async () => {

    if (busyRef.current) {
      return;
    }

    busyRef.current = true;

    const currentRequest = ++requestId.current;

    setResetting(true);
    setError("");
    setNotice("");

    try {

      const activeSession = sessionRef.current;

      if (activeSession) {

        const response =
          await financialAPI.resetChat(
            activeSession
          );

        if (currentRequest !== requestId.current) {
          return;
        }

        if (
          response.status !== "success" ||
          response.session_id !== activeSession
        ) {

          throw new Error(
            "The backend did not confirm session reset."
          );

        }

      }

      if (currentRequest !== requestId.current) {
        return;
      }

      sessionRef.current = null;

      setSessionId(null);
      setMessages([]);
      setInput("");
      setFailedRequest(null);
      setIncludePortfolio(false);

      setNotice(
        "Conversation cleared. A new session will " +
        "begin with your next message."
      );

      inputRef.current?.focus();

    } catch (err: unknown) {

      if (currentRequest !== requestId.current) {
        return;
      }

      const detail =
        err instanceof Error
          ? err.message
          : "Unknown reset error";

      setError(
        `Unable to clear conversation memory. ${detail}`
      );

    } finally {

      if (currentRequest === requestId.current) {

        busyRef.current = false;

        setResetting(false);

      }

    }

  };

  const exportConversation = () => {

    if (messages.length === 0) {
      return;
    }

    const markdown = [

      "# Nexus Research",
      "",

      `Exported: ${new Date().toLocaleString()}`,
      "",

      `Messages: ${messages.length}`,
      `Tool executions: ${allTools.length}`,
      `Successful executions: ${successfulTools}`,
      `Failed executions: ${failedTools}`,
      "",

      "AI-generated financial research.",
      "Verify numerical results and assumptions.",
      "",

      "---",
      "",

      ...messages.map((message) => {

        const speaker =
          message.role === "assistant"
            ? "NEXUS"
            : "User";

        const tools = message.tools ?? [];

        const toolDetails =
          tools.length > 0
            ? [
                "### Financial Tool Execution",
                "",
                ...tools.map((tool) =>
                  `- ${getToolLabel(tool.tool_name)} ` +
                  `(\`${tool.tool_name}\`) — ${tool.status}`
                ),
                "",
              ]
            : [];

        return [

          `## ${speaker}`,
          "",

          `*${new Date(
            message.timestamp
          ).toLocaleString()}*`,
          "",

          ...toolDetails,

          numberCitations(message.content, message.sources ?? []),
          "",
          formatSourceExport(message.sources ?? []),
          "",

          "---",
          "",

        ].join("\n");

      }),

    ].join("\n");

    const blob = new Blob(
      [markdown],
      {
        type: "text/markdown;charset=utf-8",
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      `NEXUS-Research-${
        new Date().toISOString().slice(0, 10)
      }.md`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

  };

  return (

    <div className="space-y-5">

      

      <div className="flex flex-wrap items-center
        justify-between gap-4">

        <div className="flex items-center gap-4">

          <div className="flex h-14 w-14
            items-center justify-center rounded-2xl
            border border-cyan-500/20
            bg-cyan-500/10 text-cyan-400">

            <Network size={30} />

          </div>

          <div>

            <h1 className="text-2xl font-bold
              tracking-wider text-white">

              NEXUS

            </h1>

            <p className="mt-1 text-sm text-muted">

              Financial Research

            </p>

          </div>

        </div>

        <div className="flex flex-wrap
          items-center gap-2">

          <button
            type="button"
            onClick={exportConversation}
            disabled={messages.length === 0}
            className="flex items-center gap-2
              rounded-xl border border-border
              bg-panel px-4 py-2.5 text-sm
              text-slate-300 transition
              hover:border-cyan-500/40
              hover:text-cyan-400
              disabled:cursor-not-allowed
              disabled:opacity-40"
          >

            <Download size={16} />

            Export

          </button>

          <button
            type="button"
            onClick={() => void newConversation()}
            disabled={isBusy}
            className="flex items-center gap-2
              rounded-xl border border-cyan-500/20
              bg-cyan-500/10 px-4 py-2.5
              text-sm font-medium text-cyan-400
              transition hover:bg-cyan-500/20
              disabled:cursor-not-allowed
              disabled:opacity-40"
          >

            {resetting ? (

              <Loader2
                size={17}
                className="animate-spin"
              />

            ) : (

              <Plus size={17} />

            )}

            {resetting
              ? "Clearing Memory"
              : "New Chat"}

          </button>

        </div>

      </div>

      

      <div className="flex flex-wrap items-center
        gap-3 text-xs text-muted">

        <div className="flex items-center gap-2
          rounded-full border border-border
          bg-panel px-3 py-1.5">

          <Sparkles
            size={13}
            className="text-cyan-400"
          />

          Gemini + LangGraph

        </div>

        <div className="flex items-center gap-2
          rounded-full border border-border
          bg-panel px-3 py-1.5">

          <Wrench
            size={13}
            className="text-cyan-400"
          />

          8 Financial Tools

        </div>

        <div className="flex items-center gap-2
          rounded-full border border-emerald-500/20
          bg-emerald-500/5 px-3 py-1.5
          text-emerald-400">

          <Brain size={13} />

          Conversation Memory

        </div>

        <div className="flex items-center gap-2
          rounded-full border border-border
          bg-panel px-3 py-1.5">

          <Shield
            size={13}
            className="text-cyan-400"
          />

          Research Mode

        </div>

      </div>

      

      <div className="grid grid-cols-2 gap-3
        lg:grid-cols-4">

        <div className="rounded-xl border
          border-border bg-panel p-4">

          <div className="flex items-center gap-2
            text-xs text-muted">

            <Brain
              size={15}
              className="text-cyan-400"
            />

            Conversation Session

          </div>

          <p className="mt-3 text-lg font-semibold
            text-white">

            {sessionId ? "Started" : "Ready"}

          </p>

          <p className="mt-1 font-mono text-[11px]
            text-muted">

            {sessionId
              ? sessionId.slice(0, 8)
              : "Awaiting first message"}

          </p>

        </div>

        <div className="rounded-xl border
          border-border bg-panel p-4">

          <div className="flex items-center gap-2
            text-xs text-muted">

            <Network
              size={15}
              className="text-cyan-400"
            />

            Conversation Messages

          </div>

          <p className="mt-3 text-2xl font-semibold
            text-white">

            {messages.length}

          </p>

          <p className="mt-1 text-xs text-muted">

            Current workspace

          </p>

        </div>

        <div className="rounded-xl border
          border-border bg-panel p-4">

          <div className="flex items-center gap-2
            text-xs text-muted">

            <Wrench
              size={15}
              className="text-cyan-400"
            />

            Tool Executions

          </div>

          <p className="mt-3 text-2xl font-semibold
            text-white">

            {allTools.length}

          </p>

          <p className="mt-1 text-xs text-muted">

            Reported by backend

          </p>

        </div>

        <div className="rounded-xl border
          border-border bg-panel p-4">

          <div className="flex items-center gap-2
            text-xs text-muted">

            <CheckCircle2
              size={15}
              className="text-emerald-400"
            />

            Execution Results

          </div>

          <p className="mt-3 text-lg font-semibold
            text-emerald-400">

            {successfulTools} successful

          </p>

          <p className={`mt-1 text-xs ${
            failedTools > 0
              ? "text-red-400"
              : "text-muted"
          }`}>

            {failedTools} failed

          </p>

        </div>

      </div>

      

      {notice && (

        <div className="flex items-start gap-3
          rounded-xl border border-emerald-500/20
          bg-emerald-500/5 p-4">

          <CheckCircle2
            size={18}
            className="shrink-0 text-emerald-400"
          />

          <p className="text-xs leading-5
            text-emerald-300">

            {notice}

          </p>

        </div>

      )}

      

      <div className="rounded-2xl border
        border-border bg-panel p-5">

        <div className="flex flex-wrap items-center
          justify-between gap-3">

          <div className="flex items-center gap-3">

            <div className="rounded-xl
              bg-cyan-500/10 p-3 text-cyan-400">

              <Wallet size={21} />

            </div>

            <div>

              <h2 className="text-sm font-semibold
                text-white">

                Active Portfolio Context

              </h2>

              <p className="mt-1 text-xs text-muted">

                Allow NEXUS to analyze your current holdings

              </p>

            </div>

          </div>

          <button
            type="button"
            role="switch"
            aria-label="Include portfolio context"
            aria-checked={includePortfolio}
            disabled={isBusy}
            onClick={() =>
              setIncludePortfolio(
                (previous) => !previous
              )
            }
            className="flex items-center gap-3
              disabled:opacity-50"
          >

            <span className={`text-xs font-medium ${
              includePortfolio
                ? "text-emerald-400"
                : "text-muted"
            }`}>

              {includePortfolio
                ? "Enabled"
                : "Disabled"}

            </span>

            <span className={`relative inline-flex
              h-6 w-11 items-center rounded-full
              transition-colors ${
                includePortfolio
                  ? "bg-cyan-600"
                  : "bg-slate-700"
              }`}>

              <span className={`inline-block h-4 w-4
                rounded-full bg-white
                transition-transform ${
                  includePortfolio
                    ? "translate-x-6"
                    : "translate-x-1"
                }`}
              />

            </span>

          </button>

        </div>

        

        <div className="mt-5 grid grid-cols-2
          gap-3 md:grid-cols-4">

          <div className="rounded-xl border
            border-border bg-surface p-3">

            <p className="text-xs text-muted">

              Portfolio Value

            </p>

            <p className="mt-2 text-lg font-semibold
              text-white">

              {currency(portfolioValue)}

            </p>

          </div>

          <div className="rounded-xl border
            border-border bg-surface p-3">

            <p className="text-xs text-muted">

              Active Assets

            </p>

            <p className="mt-2 text-lg font-semibold
              text-white">

              {holdings.length}

            </p>

          </div>

          <div className="rounded-xl border
            border-border bg-surface p-3">

            <p className="text-xs text-muted">

              Unrealized Gain

            </p>

            <p className={`mt-2 text-lg font-semibold ${
              unrealizedGain >= 0
                ? "text-emerald-400"
                : "text-red-400"
            }`}>

              {currency(unrealizedGain)}

            </p>

          </div>

          <div className="rounded-xl border
            border-border bg-surface p-3">

            <p className="text-xs text-muted">

              Risk-Free Rate

            </p>

            <p className="mt-2 text-lg font-semibold
              text-white">

              {(riskFreeRate * 100).toFixed(2)}%

            </p>

          </div>

        </div>

        

        <button
          type="button"
          onClick={() =>
            setShowPortfolio(
              (previous) => !previous
            )
          }
          aria-expanded={showPortfolio}
          className="mt-4 flex items-center gap-2
            text-xs font-medium text-cyan-400
            hover:text-cyan-300"
        >

          <ChevronDown
            size={15}
            className={`transition-transform ${
              showPortfolio ? "rotate-180" : ""
            }`}
          />

          {showPortfolio
            ? "Hide portfolio allocation"
            : "View portfolio allocation"}

        </button>

        {showPortfolio && (

          <div className="mt-4 space-y-3">

            {Object.entries(weights).map(
              ([ticker, weight]) => (

                <div key={ticker}>

                  <div className="mb-1.5 flex
                    items-center justify-between text-xs">

                    <span className="font-medium
                      text-slate-300">

                      {ticker}

                    </span>

                    <span className="text-muted">

                      {(weight * 100).toFixed(2)}%

                    </span>

                  </div>

                  <div className="h-2 overflow-hidden
                    rounded-full bg-slate-800">

                    <div
                      className="h-full rounded-full
                        bg-cyan-500"
                      style={{
                        width: `${weight * 100}%`,
                      }}
                    />

                  </div>

                </div>

              )
            )}

          </div>

        )}

        

        <div className="mt-4 flex items-start gap-2
          text-xs leading-5 text-muted">

          <Info
            size={14}
            className="mt-0.5 shrink-0 text-cyan-400"
          />

          <span>

            {includePortfolio
              ? "Portfolio holdings, cost basis, holding " +
                "periods and risk settings will be sent " +
                "to Gemini and retained in the current " +
                "backend conversation. Use synthetic data only."
              : "New portfolio context is not attached. " +
                "Previously shared information may remain " +
                "in conversation memory. Typed questions " +
                "are still sent to the AI service."}

          </span>

        </div>

        <p className="mt-2 pl-6 text-xs
          leading-5 text-muted">

          Use New Chat to clear the current backend
          conversation. This does not delete information
          previously transmitted to the AI provider.

        </p>

      </div>

      

      <div className="overflow-hidden rounded-2xl
        border border-border bg-surface">

        

        <div className="flex flex-wrap items-center
          justify-between gap-3 border-b
          border-border px-5 py-4">

          <div className="flex items-center gap-2">

            <Network
              size={18}
              className="text-cyan-400"
            />

            <span className="text-sm font-semibold
              text-white">

              Research Workspace

            </span>

          </div>

          <div className="flex items-center gap-3">

            <span className="flex items-center gap-1.5
              text-xs text-emerald-400">

              <Brain size={13} />

              Session Memory

            </span>

            <span className="text-xs text-muted">

              {messages.length} messages

            </span>

          </div>

        </div>

        

        <div
          role="log"
          aria-label="NEXUS conversation"
          aria-live="polite"
          className="min-h-110 max-h-162.5
            overflow-y-auto p-5 md:p-7"
        >

          

          {messages.length === 0 && (

            <div className="mx-auto max-w-4xl">

              <div className="mb-8 flex flex-col
                items-center text-center">

                <div className="mb-5 flex h-20 w-20
                  items-center justify-center
                  rounded-3xl border border-cyan-500/20
                  bg-cyan-500/10 text-cyan-400">

                  <Network size={42} />

                </div>

                <h2 className="text-3xl font-bold
                  tracking-wide text-white">

                  Meet NEXUS.

                </h2>

                <p className="mt-3 text-base
                  font-medium text-cyan-400">

                  Connecting Data to Decisions.

                </p>

                <p className="mt-3 max-w-lg text-sm
                  leading-6 text-muted">

                  Explore portfolio optimization,
                  quantitative risk analytics,
                  tax-aware transitions, historical
                  backtesting, market stress testing
                  probabilistic wealth modeling and document research
                  through natural language.

                </p>

                <div className="mt-5 flex flex-wrap
                  justify-center gap-3">

                  <span className="flex items-center
                    gap-2 rounded-lg border border-border
                    bg-panel px-3 py-2 text-xs
                    text-slate-300">

                    <Brain
                      size={15}
                      className="text-emerald-400"
                    />

                    Context-aware conversations

                  </span>

                  <span className="flex items-center
                    gap-2 rounded-lg border border-border
                    bg-panel px-3 py-2 text-xs
                    text-slate-300">

                    <Wrench
                      size={15}
                      className="text-cyan-400"
                    />

                    Transparent tool execution

                  </span>

                </div>

              </div>

              <p className="mb-4 text-xs font-semibold
                uppercase tracking-wider text-muted">

                Suggested Research

              </p>

              <SuggestedPrompts
                onSelect={(prompt) => {
                  setInput(prompt);
                  inputRef.current?.focus();
                }}
                disabled={isBusy}
              />

              {!includePortfolio && (

                <p className="mt-4 text-center
                  text-xs text-muted">

                  Enable portfolio context before
                  asking about your active holdings.

                </p>

              )}

            </div>

          )}

          

          {messages.length > 0 && (

            <div className="mx-auto max-w-4xl
              space-y-7">

              {messages.map((message) => (

                <ChatMessage
                  key={message.id}
                  message={message}
                />

              ))}

            </div>

          )}

          

          {loading && (

            <div className="mx-auto mt-7 flex
              max-w-4xl items-start gap-3">

              <div className="flex h-10 w-10
                shrink-0 items-center justify-center
                rounded-xl bg-cyan-500/10
                text-cyan-400">

                <Network size={21} />

              </div>

              <div className="rounded-2xl border
                border-border bg-panel px-5 py-4">

                <div className="flex items-center gap-3">

                  <Loader2
                    size={18}
                    className="animate-spin text-cyan-400"
                  />

                  <span className="text-sm text-slate-200">

                    NEXUS is processing your request...

                  </span>

                </div>

                <p className="mt-2 text-xs text-muted">

                  Analyzing your question and relevant
                  conversation context.

                </p>

                <p className="mt-1 text-xs text-muted">

                  Tool execution details will appear
                  after the response is received.

                </p>

              </div>

            </div>

          )}

          

          {error && (

            <div className="mx-auto mt-5 max-w-4xl
              rounded-xl border border-red-500/20
              bg-red-500/5 p-4">

              <div className="flex items-start gap-3">

                <AlertTriangle
                  size={19}
                  className="mt-0.5 shrink-0
                    text-red-400"
                />

                <div className="flex-1">

                  <p className="text-sm font-semibold
                    text-red-400">

                    Request unsuccessful

                  </p>

                  <p className="mt-2 text-xs leading-5
                    text-slate-400">

                    {error}

                  </p>

                  <p className="mt-2 text-xs text-muted">

                    Check that the FastAPI server is
                    running and your Gemini API quota
                    is available.

                  </p>

                  {failedRequest && (

                    <>

                      <p className="mt-2 text-xs
                        leading-5 text-muted">

                        Retrying may repeat a request
                        that was partially processed
                        by the backend.

                      </p>

                      <button
                        type="button"
                        onClick={() => void retryRequest()}
                        disabled={isBusy}
                        className="mt-3 flex items-center
                          gap-2 rounded-lg border
                          border-red-500/20 px-3 py-2
                          text-xs text-red-300
                          hover:bg-red-500/10
                          disabled:opacity-50"
                      >

                        <RefreshCw size={14} />

                        Retry Request

                      </button>

                    </>

                  )}

                </div>

              </div>

            </div>

          )}

          <div ref={chatEndRef} />

        </div>

        

        <div className="border-t border-border
          bg-panel p-4 md:p-5">

          <div className="mx-auto max-w-4xl">

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage();
              }}
            >

              <div className="rounded-2xl border
                border-border bg-background p-3
                transition-colors
                focus-within:border-cyan-500/50">

                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(event) =>
                    setInput(event.target.value)
                  }
                  onKeyDown={(event) => {

                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {

                      event.preventDefault();

                      if (!isBusy && !failedRequest) {
                        void sendMessage();
                      }

                    }

                  }}
                  placeholder={
                    messages.length > 0
                      ? "Ask a follow-up question..."
                      : "Ask about portfolios, financial data or indexed documents..."
                  }
                  rows={3}
                  maxLength={4000}
                  disabled={isBusy || !!failedRequest}
                  className="w-full resize-y
                    bg-transparent px-2 py-1
                    text-sm leading-6 text-white
                    outline-none
                    placeholder:text-slate-500
                    disabled:opacity-60"
                />

                <div className="mt-2 flex flex-wrap
                  items-center justify-between gap-2">

                  <div className="flex flex-wrap
                    items-center gap-3">

                    <span className={`flex items-center
                      gap-1.5 text-xs ${
                        includePortfolio
                          ? "text-cyan-400"
                          : "text-muted"
                      }`}>

                      <Wallet size={13} />

                      {includePortfolio
                        ? "Portfolio context on"
                        : "Portfolio context off"}

                    </span>

                    <span className="flex items-center
                      gap-1.5 text-xs text-emerald-400">

                      <Brain size={13} />

                      Session memory

                    </span>

                    <span className="text-xs text-muted">

                      {input.length}/4000

                    </span>

                  </div>

                  <button
                    type="submit"
                    disabled={
                      !input.trim() ||
                      isBusy ||
                      !!failedRequest
                    }
                    className="flex items-center gap-2
                      rounded-xl bg-cyan-600
                      px-4 py-2.5 text-sm font-semibold
                      text-white transition
                      hover:bg-cyan-500
                      disabled:cursor-not-allowed
                      disabled:opacity-40"
                  >

                    {loading ? (

                      <Loader2
                        size={17}
                        className="animate-spin"
                      />

                    ) : (

                      <Send size={17} />

                    )}

                    {loading
                      ? "Processing"
                      : "Send"}

                  </button>

                </div>

              </div>

            </form>

            <div className="mt-3 flex flex-wrap
              items-center justify-between gap-2
              text-xs text-muted">

              <span>

                Enter to send · Shift + Enter for new line

              </span>

              <span>

                Recent conversation context is reused.

              </span>

            </div>

          </div>

        </div>

      </div>

      

      <div className="flex items-start gap-3
        rounded-xl border border-border
        bg-panel p-4">

        <Brain
          size={19}
          className="mt-0.5 shrink-0 text-cyan-400"
        />

        <div>

          <p className="text-sm font-semibold
            text-white">

            Conversational Intelligence

          </p>

          <p className="mt-2 text-xs leading-6
            text-muted">

            NEXUS uses LangGraph session checkpoints
            to retain recent conversation context.
            You can refer to previously optimized
            portfolios, financial calculations and
            research results without repeating every
            input.

          </p>

          <p className="mt-2 text-xs leading-6
            text-muted">

            Memory is stored in backend RAM and is lost
            when the backend restarts. Older messages
            may fall outside the model's active context
            window. Leaving this page or refreshing
            starts a new frontend workspace.

          </p>

        </div>

      </div>

      

      <div className="flex items-start gap-3
        rounded-xl border border-border
        bg-panel p-4">

        <Shield
          size={19}
          className="mt-0.5 shrink-0 text-cyan-400"
        />

        <div>

          <p className="text-sm font-semibold
            text-white">

            Research & Responsible AI

          </p>

          <p className="mt-2 text-xs leading-6
            text-muted">

            NEXUS is an educational financial research
            assistant powered by Gemini and LangGraph.
            Financial outputs are based on available
            historical data, model assumptions and
            quantitative tools.

            AI-generated responses may contain errors
            and should be independently verified.
            Historical performance does not guarantee
            future results.

            NEXUS does not execute trades or provide
            licensed financial advice.

          </p>

        </div>

      </div>

    </div>

  );

}
