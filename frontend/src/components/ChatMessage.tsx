import { useState } from "react";

import {
  Network,
  User,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Wrench,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { ToolExecution, DocumentSource } from "../services/api";
import DocumentCitations from "./DocumentCitations";
import {
  numberCitations,
  formatSourceExport,
} from "../utils/documentCitations";
import { getToolLabel } from "../utils/toolLabels";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  tools?: ToolExecution[];
  sources?: DocumentSource[];
}

interface ChatMessageProps {
  message: Message;
}

function ToolExecutionPanel({
  tools,
}: {
  tools: ToolExecution[];
}) {

  const [expanded, setExpanded] = useState(true);

  const successCount = tools.filter(
    (tool) => tool.status === "success"
  ).length;

  const errorCount = tools.filter(
    (tool) => tool.status === "error"
  ).length;

  if (tools.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 overflow-hidden rounded-xl
      border border-cyan-500/15 bg-background">

      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full flex-wrap items-center
          justify-between gap-3 px-4 py-3 text-left
          transition hover:bg-slate-800/40"
      >

        <div className="flex items-center gap-2">

          <Wrench
            size={15}
            className="text-cyan-400"
          />

          <span className="text-xs font-semibold
            text-slate-200">

            Financial Tool Execution

          </span>

          <span className="rounded-full bg-cyan-500/10
            px-2 py-0.5 text-xs text-cyan-400">

            {tools.length}

          </span>

        </div>

        <div className="flex items-center gap-3">

          {successCount > 0 && (
            <span className="text-xs text-emerald-400">
              {successCount} successful
            </span>
          )}

          {errorCount > 0 && (
            <span className="text-xs text-red-400">
              {errorCount} failed
            </span>
          )}

          <ChevronDown
            size={15}
            className={`text-muted transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />

        </div>

      </button>

      {expanded && (

        <div className="space-y-2 border-t
          border-border p-3">

          {tools.map((tool, index) => {

            const successful =
              tool.status === "success";

            return (

              <div
                key={`${tool.tool_call_id}-${index}`}
                className="flex items-center gap-3
                  rounded-lg border border-border
                  bg-panel p-3"
              >

                <div className={`flex h-9 w-9
                  shrink-0 items-center justify-center
                  rounded-lg ${
                    successful
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-red-500/10 text-red-400"
                  }`}>

                  {successful ? (
                    <CheckCircle2 size={19} />
                  ) : (
                    <AlertCircle size={19} />
                  )}

                </div>

                <div className="min-w-0 flex-1">

                  <p className="text-xs font-semibold
                    text-slate-200">

                    {getToolLabel(tool.tool_name)}

                  </p>

                  <p className="mt-1 wrap-break-word
                    font-mono text-[10px] text-muted">

                    {tool.tool_name}

                  </p>

                </div>

                <span className={`rounded-full px-2.5
                  py-1 text-[10px] font-medium ${
                    successful
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-red-500/10 text-red-400"
                  }`}>

                  {successful ? "Success" : "Error"}

                </span>

              </div>

            );

          })}

          <p className="px-1 text-[11px] leading-5
            text-muted">

            Execution records are reported by the
            LangGraph backend. A successful execution
            does not guarantee that every assumption
            or AI interpretation is correct.

          </p>

        </div>

      )}

    </div>
  );
}

export default function ChatMessage({
  message,
}: ChatMessageProps) {

  const sources = message.sources ?? [];
  const content = numberCitations(message.content, sources);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const isAssistant =
    message.role === "assistant";

  const copyMessage = async () => {

    try {

      await navigator.clipboard.writeText(
        [content, formatSourceExport(sources)]
          .filter(Boolean)
          .join("\n\n")
      );

      setCopied(true);
      setCopyError(false);

      setTimeout(
        () => setCopied(false),
        2000
      );

    } catch {

      setCopyError(true);

    }

  };

  return (

    <div className={`flex items-start gap-3 ${
      isAssistant ? "" : "flex-row-reverse"
    }`}>

      

      <div className={`flex h-10 w-10 shrink-0
        items-center justify-center rounded-xl ${
          isAssistant
            ? "bg-cyan-500/10 text-cyan-400"
            : "bg-slate-700 text-slate-200"
        }`}>

        {isAssistant ? (
          <Network size={21} />
        ) : (
          <User size={20} />
        )}

      </div>

      

      <div className={`min-w-0 max-w-[88%] ${
        isAssistant ? "flex-1" : ""
      }`}>

        <div className={`mb-2 flex items-center gap-3 ${
          isAssistant ? "" : "justify-end"
        }`}>

          <span className="text-sm font-semibold
            text-white">

            {isAssistant ? "NEXUS" : "You"}

          </span>

          <span className="text-xs text-muted">

            {new Date(
              message.timestamp
            ).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}

          </span>

        </div>

        

        <div className={`rounded-2xl border px-5 py-4 ${
          isAssistant
            ? "border-border bg-panel"
            : "border-cyan-500/20 bg-cyan-500/10"
        }`}>

          {isAssistant ? (

            <>

              {message.tools &&
                message.tools.length > 0 && (

                  <ToolExecutionPanel
                    tools={message.tools}
                  />

                )}

              <div className="nexus-markdown
                wrap-break-word text-sm leading-7
                text-slate-200">

                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  skipHtml
                  components={{
                    a: ({ children }) => (
                      <span>{children}</span>
                    ),
                    img: () => null,
                  }}
                >

                  {content}

                </ReactMarkdown>

              </div>

              <DocumentCitations sources={sources} />

            </>

          ) : (

            <p className="whitespace-pre-wrap
              wrap-break-word text-sm leading-7
              text-slate-100">

              {message.content}

            </p>

          )}

        </div>

        

        {isAssistant && (

          <div className="mt-2 flex flex-wrap
            items-center gap-3">

            <button
              type="button"
              onClick={copyMessage}
              className="flex items-center gap-2
                rounded-lg px-2 py-1 text-xs
                text-muted transition
                hover:bg-slate-800
                hover:text-cyan-400"
            >

              {copied ? (
                <Check size={14} />
              ) : (
                <Copy size={14} />
              )}

              {copied
                ? "Copied"
                : "Copy response"}

            </button>

            {message.tools &&
              message.tools.length > 0 && (

                <span className="flex items-center
                  gap-1.5 text-xs text-muted">

                  <Wrench size={12} />

                  {message.tools.length} tool
                  {message.tools.length !== 1
                    ? " executions"
                    : " execution"}

                </span>

              )}

            {copyError && (

              <span className="text-xs text-red-400">

                Unable to copy response.

              </span>

            )}

          </div>

        )}

      </div>

    </div>

  );

}
