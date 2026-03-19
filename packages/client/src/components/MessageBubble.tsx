import type { ConversationMessage, ToolUseContent, ToolResultContent } from "@web-cc/shared";
import { MarkdownContent } from "./MarkdownContent";
import { ToolCard } from "./ToolCard";

interface MessageBubbleProps {
  message: ConversationMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  if (message.role === "system") {
    const text = message.content
      .filter((c) => c.type === "text")
      .map((c) => (c as { text: string }).text)
      .join("");
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs text-gray-500 bg-gray-800/50 px-3 py-1 rounded-full">
          {text}
        </span>
      </div>
    );
  }

  const isUser = message.role === "user";

  // Collect tool_use and tool_result pairs
  const toolPairs: Array<{
    toolUse: ToolUseContent;
    toolResult?: ToolResultContent;
  }> = [];
  const textBlocks: string[] = [];

  for (const block of message.content) {
    if (block.type === "text") {
      textBlocks.push(block.text);
    } else if (block.type === "tool_use") {
      toolPairs.push({ toolUse: block });
    } else if (block.type === "tool_result") {
      // Find matching tool_use
      const pair = toolPairs.find(
        (p) => p.toolUse.toolUseId === block.toolUseId,
      );
      if (pair) {
        pair.toolResult = block;
      } else {
        // Orphan result - still show it
        toolPairs.push({
          toolUse: {
            type: "tool_use",
            toolUseId: block.toolUseId,
            toolName: "unknown",
            input: {},
          },
          toolResult: block,
        });
      }
    }
  }

  const combinedText = textBlocks.join("");

  return (
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4 px-4`}
    >
      <div
        className={`max-w-[85%] ${
          isUser
            ? "bg-blue-600/20 border border-blue-500/30 rounded-2xl rounded-br-md px-4 py-3"
            : "w-full"
        }`}
      >
        {isUser && combinedText && (
          <p className="text-gray-100 whitespace-pre-wrap">{combinedText}</p>
        )}

        {!isUser && (
          <>
            {combinedText && (
              <div className="prose prose-invert prose-sm max-w-none">
                <MarkdownContent content={combinedText} />
              </div>
            )}
            {toolPairs.map((pair) => (
              <ToolCard
                key={pair.toolUse.toolUseId}
                toolUse={pair.toolUse}
                toolResult={pair.toolResult}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
