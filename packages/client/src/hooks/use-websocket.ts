import { useEffect, useRef, useCallback } from "react";
import type { ClientMessage, ServerMessage } from "@web-cc/shared";
import { useSessionStore } from "../stores/session-store";
import { useMessageStore } from "../stores/message-store";

function getToken(): string | null {
  // Try URL query param first, then sessionStorage
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get("token");
  if (urlToken) {
    sessionStorage.setItem("web-cc-token", urlToken);
    // Clean token from URL bar (avoid leaking in screenshots/history)
    const clean = new URL(window.location.href);
    clean.searchParams.delete("token");
    window.history.replaceState({}, "", clean.toString());
    return urlToken;
  }
  return sessionStorage.getItem("web-cc-token");
}

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const setConnected = useSessionStore((s) => s.setConnected);
  const setSessionId = useSessionStore((s) => s.setSessionId);
  const setCwd = useSessionStore((s) => s.setCwd);
  const setSessions = useSessionStore((s) => s.setSessions);
  const addOrUpdateSession = useSessionStore((s) => s.addOrUpdateSession);
  const setProjectDirs = useSessionStore((s) => s.setProjectDirs);

  const addAssistantText = useMessageStore((s) => s.addAssistantText);
  const appendToLastAssistant = useMessageStore(
    (s) => s.appendToLastAssistant,
  );
  const addToolUse = useMessageStore((s) => s.addToolUse);
  const addToolResult = useMessageStore((s) => s.addToolResult);
  const addSystemMessage = useMessageStore((s) => s.addSystemMessage);
  const setStreaming = useMessageStore((s) => s.setStreaming);

  const connect = useCallback(() => {
    const token = getToken();
    if (!token) {
      addSystemMessage(
        "No access token. Open the URL provided by the server (with ?token=...).",
      );
      return;
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("[WS] Connected");
      setConnected(true);
      send({ type: "list_sessions" });
      send({ type: "list_project_dirs" });
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data) as ServerMessage;
      handleMessage(msg);
    };

    ws.onclose = (event) => {
      console.log("[WS] Disconnected", event.code, event.reason);
      setConnected(false);
      wsRef.current = null;

      if (event.code === 4001) {
        // Auth failed - clear stored token and show message
        sessionStorage.removeItem("web-cc-token");
        addSystemMessage(
          "Authentication failed. Please use the URL with a valid token.",
        );
        return;
      }

      reconnectTimer.current = setTimeout(connect, 3000);
    };

    ws.onerror = (err) => {
      console.error("[WS] Error:", err);
    };
  }, []);

  const handleMessage = useCallback(
    (msg: ServerMessage) => {
      switch (msg.type) {
        case "init": {
          const msgStore = useMessageStore.getState();
          msgStore.initSession(msg.sessionId);
          msgStore.setActiveSession(msg.sessionId);
          setSessionId(msg.sessionId);
          setCwd(msg.cwd);
          addOrUpdateSession({
            sessionId: msg.sessionId,
            cwd: msg.cwd,
            createdAt: new Date().toISOString(),
          });
          addSystemMessage(`Session started in ${msg.cwd}`);
          break;
        }

        case "assistant_text":
          if (msg.isStreaming) {
            appendToLastAssistant(msg.text, msg.sessionId);
          } else {
            addAssistantText(msg.text, msg.sessionId);
          }
          break;

        case "tool_use":
          addToolUse(msg.toolUseId, msg.toolName, msg.input, msg.sessionId);
          break;

        case "tool_result":
          addToolResult(msg.toolUseId, msg.output, msg.isError, msg.sessionId);
          break;

        case "result":
          setStreaming(false, msg.sessionId);
          if (msg.text) {
            addAssistantText(msg.text, msg.sessionId);
          }
          break;

        case "error":
          setStreaming(false, msg.sessionId);
          addSystemMessage(`Error: ${msg.message}`, msg.sessionId);
          break;

        case "session_list":
          setSessions(msg.sessions);
          break;

        case "project_dir_list":
          setProjectDirs(msg.dirs, msg.basePath);
          break;

        case "permission_request":
          break;
      }
    },
    [
      setSessionId,
      setCwd,
      addAssistantText,
      appendToLastAssistant,
      addToolUse,
      addToolResult,
      addSystemMessage,
      setStreaming,
      setSessions,
      addOrUpdateSession,
      setProjectDirs,
    ],
  );

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const sendMessage = useCallback(
    (text: string) => {
      const sessionId = useSessionStore.getState().currentSessionId;
      if (!sessionId) return;
      setStreaming(true, sessionId);
      send({ type: "send_message", text, sessionId });
    },
    [send, setStreaming],
  );

  const switchSession = useCallback(
    (sessionId: string) => {
      const msgStore = useMessageStore.getState();
      msgStore.setActiveSession(sessionId);
      const session = useSessionStore
        .getState()
        .sessions.find((s) => s.sessionId === sessionId);
      if (session) {
        setSessionId(session.sessionId);
        setCwd(session.cwd);
      }
      send({ type: "switch_session", sessionId });
    },
    [send, setSessionId, setCwd],
  );

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return { send, sendMessage, switchSession };
}
