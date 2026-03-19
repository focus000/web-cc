export interface ConversationMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: MessageContent[];
  timestamp: number;
}

export type MessageContent =
  | TextContent
  | ToolUseContent
  | ToolResultContent;

export interface TextContent {
  type: "text";
  text: string;
}

export interface ToolUseContent {
  type: "tool_use";
  toolUseId: string;
  toolName: string;
  input: Record<string, unknown>;
}

export interface ToolResultContent {
  type: "tool_result";
  toolUseId: string;
  output: string;
  isError: boolean;
}
