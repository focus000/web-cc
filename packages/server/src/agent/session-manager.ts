import { query } from "@anthropic-ai/claude-agent-sdk";
import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import type { ServerMessage } from "@web-cc/shared";

const DEFAULT_TOOLS = [
  "Read",
  "Write",
  "Edit",
  "Bash",
  "Glob",
  "Grep",
  "WebSearch",
  "WebFetch",
];

export class SessionManager {
  private sessions = new Map<
    string,
    { sessionId: string; cwd: string; createdAt: string; lastMessage?: string }
  >();
  private sessionByCwd = new Map<string, string>();
  private provisionalToSdk = new Map<string, string>();

  async startSession(ws: WebSocket, cwd: string): Promise<string> {
    const provisionalId = randomUUID();
    this.sessions.set(provisionalId, {
      sessionId: provisionalId,
      cwd,
      createdAt: new Date().toISOString(),
    });
    this.sessionByCwd.set(cwd, provisionalId);
    this.send(ws, { type: "init", sessionId: provisionalId, cwd });
    return provisionalId;
  }

  async runQuery(
    ws: WebSocket,
    prompt: string,
    cwd: string,
    sessionId?: string,
  ): Promise<string | undefined> {
    try {
      const lookupId = sessionId ?? this.sessionByCwd.get(cwd);
      const sdkId = lookupId
        ? this.provisionalToSdk.get(lookupId)
        : undefined;

      const baseOptions = {
        cwd,
        allowedTools: DEFAULT_TOOLS,
        permissionMode: "bypassPermissions" as const,
        allowDangerouslySkipPermissions: true,
        stderr: (data: string) => console.error(`[SDK:${lookupId?.slice(0, 8)}] ${data}`),
      };

      const options = sdkId
        ? { ...baseOptions, resume: sdkId }
        : baseOptions;

      const iterator = query({ prompt, options });
      let capturedSdkId: string | undefined;

      for await (const message of iterator) {
        const captured = this.handleSDKMessage(ws, message, lookupId);
        if (captured) {
          capturedSdkId = captured;
        }
      }

      if (capturedSdkId && lookupId && !this.provisionalToSdk.has(lookupId)) {
        this.provisionalToSdk.set(lookupId, capturedSdkId);
      }

      if (lookupId) {
        const session = this.sessions.get(lookupId);
        if (session) {
          session.lastMessage = prompt;
        }
      }

      return lookupId;
    } catch (error) {
      console.error(`[SessionManager] runQuery error for session ${sessionId}:`, error);
      const errMsg =
        error instanceof Error ? error.message : "Unknown error occurred";
      this.send(ws, { type: "error", message: errMsg, sessionId });
      return undefined;
    }
  }

  /** Returns SDK sessionId if init message was captured */
  private handleSDKMessage(
    ws: WebSocket,
    message: unknown,
    sessionId?: string,
  ): string | undefined {
    const msg = message as Record<string, unknown>;

    if (msg.type === "system") {
      if (msg.subtype === "init") {
        const data = msg.data as Record<string, unknown> | undefined;
        const sid =
          ((msg as Record<string, unknown>).session_id as string) ??
          (data?.session_id as string) ??
          "unknown";
        return sid;
      }
      return undefined;
    }

    if ("result" in msg) {
      this.send(ws, {
        type: "result",
        text: msg.result as string,
        stopReason: (msg.stop_reason as string) ?? "end_turn",
        sessionId,
      });
      return undefined;
    }

    if (msg.type === "assistant" || Array.isArray(msg.content)) {
      const content = msg.content as Array<Record<string, unknown>>;
      if (!content) return undefined;

      for (const block of content) {
        if (block.type === "text") {
          this.send(ws, {
            type: "assistant_text",
            text: block.text as string,
            isStreaming: false,
            sessionId,
          });
        } else if (block.type === "tool_use") {
          this.send(ws, {
            type: "tool_use",
            toolUseId: block.id as string,
            toolName: block.name as string,
            input: (block.input as Record<string, unknown>) ?? {},
            sessionId,
          });
        } else if (block.type === "tool_result") {
          this.send(ws, {
            type: "tool_result",
            toolUseId: block.tool_use_id as string,
            output:
              typeof block.content === "string"
                ? block.content
                : JSON.stringify(block.content),
            isError: (block.is_error as boolean) ?? false,
            sessionId,
          });
        }
      }
      return undefined;
    }

    if (typeof msg.text === "string") {
      this.send(ws, {
        type: "assistant_text",
        text: msg.text,
        isStreaming: false,
        sessionId,
      });
    }

    return undefined;
  }

  getSession(sessionId: string) {
    return this.sessions.get(sessionId);
  }

  getSessionList() {
    return Array.from(this.sessions.values());
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }
}
