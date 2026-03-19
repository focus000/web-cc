// ========== Server → Client Messages ==========

export interface InitMessage {
  type: "init";
  sessionId: string;
  cwd: string;
}

export interface AssistantTextMessage {
  type: "assistant_text";
  text: string;
  isStreaming: boolean;
  sessionId?: string;
}

export interface ToolUseMessage {
  type: "tool_use";
  toolUseId: string;
  toolName: string;
  input: Record<string, unknown>;
  sessionId?: string;
}

export interface ToolResultMessage {
  type: "tool_result";
  toolUseId: string;
  output: string;
  isError: boolean;
  sessionId?: string;
}

export interface PermissionRequestMessage {
  type: "permission_request";
  requestId: string;
  toolName: string;
  input: Record<string, unknown>;
  description: string;
}

export interface ResultMessage {
  type: "result";
  text: string;
  stopReason: string;
  sessionId?: string;
}

export interface ErrorMessage {
  type: "error";
  message: string;
  code?: string;
  sessionId?: string;
}

export interface SessionListMessage {
  type: "session_list";
  sessions: SessionInfo[];
}

export interface ProjectDirListMessage {
  type: "project_dir_list";
  dirs: string[];
  basePath: string;
}

export type ServerMessage =
  | InitMessage
  | AssistantTextMessage
  | ToolUseMessage
  | ToolResultMessage
  | PermissionRequestMessage
  | ResultMessage
  | ErrorMessage
  | SessionListMessage
  | ProjectDirListMessage;

// ========== Client → Server Messages ==========

export interface SendMessageCommand {
  type: "send_message";
  text: string;
  sessionId: string;
}

export interface PermissionResponseCommand {
  type: "permission_response";
  requestId: string;
  allow: boolean;
}

export interface StartSessionCommand {
  type: "start_session";
  cwd?: string;
}

export interface ListSessionsCommand {
  type: "list_sessions";
}

export interface InterruptCommand {
  type: "interrupt";
}

export interface SwitchSessionCommand {
  type: "switch_session";
  sessionId: string;
}

export interface ListProjectDirsCommand {
  type: "list_project_dirs";
}

export type ClientMessage =
  | SendMessageCommand
  | PermissionResponseCommand
  | StartSessionCommand
  | ListSessionsCommand
  | InterruptCommand
  | SwitchSessionCommand
  | ListProjectDirsCommand;

// ========== Shared Types ==========

export interface SessionInfo {
  sessionId: string;
  cwd: string;
  lastMessage?: string;
  createdAt: string;
}
