import { useState } from "react";
import type { ToolUseContent, ToolResultContent } from "@web-cc/shared";

interface ToolCardProps {
  toolUse: ToolUseContent;
  toolResult?: ToolResultContent;
}

const TOOL_ICONS: Record<string, string> = {
  Read: "file-text",
  Write: "file-plus",
  Edit: "pencil",
  Bash: "terminal",
  Glob: "search",
  Grep: "file-search",
  WebSearch: "globe",
  WebFetch: "download",
};

function getToolLabel(name: string): string {
  return name;
}

function formatInput(input: Record<string, unknown>): string {
  if (input.command) return String(input.command);
  if (input.file_path) return String(input.file_path);
  if (input.pattern) return String(input.pattern);
  if (input.query) return String(input.query);
  if (input.url) return String(input.url);

  const keys = Object.keys(input);
  if (keys.length === 0) return "";
  return keys.map((k) => `${k}: ${JSON.stringify(input[k])}`).join(", ");
}

export function ToolCard({ toolUse, toolResult }: ToolCardProps) {
  const [expanded, setExpanded] = useState(false);

  const isError = toolResult?.isError ?? false;
  const statusColor = toolResult
    ? isError
      ? "border-red-500/30 bg-red-950/20"
      : "border-green-500/30 bg-green-950/20"
    : "border-yellow-500/30 bg-yellow-950/20 animate-pulse";

  const summary = formatInput(toolUse.input);

  return (
    <div
      className={`my-2 rounded-lg border ${statusColor} overflow-hidden transition-all`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors"
      >
        <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-gray-700 text-gray-300">
          {getToolLabel(toolUse.toolName)}
        </span>
        <span className="text-sm text-gray-400 truncate flex-1">
          {summary}
        </span>
        <span className="text-xs text-gray-500">
          {expanded ? "\u25B2" : "\u25BC"}
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-2">
          <div>
            <div className="text-xs text-gray-500 mb-1">Input</div>
            <pre className="text-xs bg-gray-900 rounded p-2 overflow-x-auto text-gray-300">
              {JSON.stringify(toolUse.input, null, 2)}
            </pre>
          </div>
          {toolResult && (
            <div>
              <div className="text-xs text-gray-500 mb-1">
                {isError ? "Error" : "Output"}
              </div>
              <pre
                className={`text-xs rounded p-2 overflow-x-auto max-h-64 ${
                  isError
                    ? "bg-red-950/30 text-red-300"
                    : "bg-gray-900 text-gray-300"
                }`}
              >
                {toolResult.output.length > 2000
                  ? toolResult.output.substring(0, 2000) + "\n... (truncated)"
                  : toolResult.output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
