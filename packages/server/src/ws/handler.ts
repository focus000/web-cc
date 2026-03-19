import type { WebSocket } from "ws";
import type { ClientMessage } from "@web-cc/shared";
import { homedir } from "node:os";
import { readdir, stat, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { SessionManager } from "../agent/session-manager.js";

const PROJECTS_BASE = join(homedir(), "projects");

const sessionManager = new SessionManager();

interface ConnectionState {
  sessionId?: string;
  cwd: string;
  processingSessionIds: Set<string>;
}

export function handleWebSocketConnection(ws: WebSocket): void {
  const state: ConnectionState = {
    cwd: PROJECTS_BASE,
    processingSessionIds: new Set(),
  };

  console.log("[WS] Client connected");

  ws.on("message", async (data: Buffer) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(data.toString()) as ClientMessage;
    } catch {
      ws.send(
        JSON.stringify({ type: "error", message: "Invalid JSON message" }),
      );
      return;
    }

    switch (msg.type) {
      case "start_session": {
        state.cwd = msg.cwd ?? PROJECTS_BASE;
        console.log(`[WS] Starting session in ${state.cwd}`);
        const provisionalId = await sessionManager.startSession(ws, state.cwd);
        state.sessionId = provisionalId;
        ws.send(JSON.stringify({ type: "session_list", sessions: sessionManager.getSessionList() }));
        break;
      }

      case "send_message": {
        const targetSessionId = msg.sessionId ?? state.sessionId;
        if (!targetSessionId) {
          ws.send(JSON.stringify({ type: "error", message: "No active session" }));
          return;
        }
        if (state.processingSessionIds.has(targetSessionId)) {
          ws.send(JSON.stringify({
            type: "error",
            message: "Session is already processing a request",
            sessionId: targetSessionId,
          }));
          return;
        }

        state.processingSessionIds.add(targetSessionId);
        const session = sessionManager.getSession(targetSessionId);
        const targetCwd = session?.cwd ?? state.cwd;
        console.log(
          `[WS] Processing message for session ${targetSessionId}: ${msg.text.substring(0, 50)}...`,
        );

        try {
          const resolvedId = await sessionManager.runQuery(
            ws,
            msg.text,
            targetCwd,
            targetSessionId,
          );
          if (resolvedId) {
            ws.send(JSON.stringify({ type: "session_list", sessions: sessionManager.getSessionList() }));
          }
        } finally {
          state.processingSessionIds.delete(targetSessionId);
        }
        break;
      }

      case "list_sessions": {
        const sessions = sessionManager.getSessionList();
        ws.send(JSON.stringify({ type: "session_list", sessions }));
        break;
      }

      case "permission_response": {
        // Phase 2: will be handled by permission bridge
        console.log(
          `[WS] Permission response: ${msg.requestId} = ${msg.allow}`,
        );
        break;
      }

      case "interrupt": {
        console.log("[WS] Interrupt requested");
        // Phase 2: will use ClaudeSDKClient.interrupt()
        break;
      }

      case "switch_session": {
        const session = sessionManager.getSession(msg.sessionId);
        if (session) {
          state.sessionId = session.sessionId;
          state.cwd = session.cwd;
          console.log(`[WS] Switched to session ${session.sessionId}`);
        } else {
          ws.send(JSON.stringify({ type: "error", message: "Session not found" }));
        }
        break;
      }

      case "list_project_dirs": {
        try {
          await mkdir(PROJECTS_BASE, { recursive: true });
          const entries = await readdir(PROJECTS_BASE);
          const dirs: string[] = [];
          for (const entry of entries) {
            const s = await stat(join(PROJECTS_BASE, entry));
            if (s.isDirectory() && !entry.startsWith(".")) dirs.push(entry);
          }
          dirs.sort();
          ws.send(JSON.stringify({ type: "project_dir_list", dirs, basePath: PROJECTS_BASE }));
        } catch {
          ws.send(JSON.stringify({ type: "project_dir_list", dirs: [], basePath: PROJECTS_BASE }));
        }
        break;
      }

      default:
        ws.send(
          JSON.stringify({
            type: "error",
            message: `Unknown message type: ${(msg as Record<string, unknown>).type}`,
          }),
        );
    }
  });

  ws.on("close", () => {
    console.log("[WS] Client disconnected");
  });

  ws.on("error", (err) => {
    console.error("[WS] WebSocket error:", err.message);
  });
}
