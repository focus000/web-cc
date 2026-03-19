import { create } from "zustand";
import type { ConversationMessage, MessageContent } from "@web-cc/shared";

let messageCounter = 0;
function nextId(): string {
  return `msg-${Date.now()}-${++messageCounter}`;
}

interface MessageState {
  messagesBySession: Record<string, ConversationMessage[]>;
  activeSessionId: string | null;
  streamingBySession: Record<string, boolean>;

  setActiveSession: (sessionId: string) => void;
  initSession: (sessionId: string) => void;
  migrateSession: (fromId: string, toId: string) => void;
  addUserMessage: (text: string) => void;
  addAssistantText: (text: string, targetSessionId?: string) => void;
  appendToLastAssistant: (text: string, targetSessionId?: string) => void;
  addToolUse: (
    toolUseId: string,
    toolName: string,
    input: Record<string, unknown>,
    targetSessionId?: string,
  ) => void;
  addToolResult: (
    toolUseId: string,
    output: string,
    isError: boolean,
    targetSessionId?: string,
  ) => void;
  addSystemMessage: (text: string, targetSessionId?: string) => void;
  setStreaming: (streaming: boolean, targetSessionId?: string) => void;
  clearMessages: () => void;
}

function getMessages(state: MessageState, targetSessionId?: string): ConversationMessage[] {
  const sid = targetSessionId ?? state.activeSessionId ?? "";
  return state.messagesBySession[sid] ?? [];
}

function setMessages(
  state: MessageState,
  msgs: ConversationMessage[],
  targetSessionId?: string,
): Partial<MessageState> {
  const sid = targetSessionId ?? state.activeSessionId;
  if (!sid) return {};
  return {
    messagesBySession: {
      ...state.messagesBySession,
      [sid]: msgs,
    },
  };
}

export const useMessageStore = create<MessageState>((set) => ({
  messagesBySession: {},
  activeSessionId: null,
  streamingBySession: {},

  setActiveSession: (sessionId) => set({ activeSessionId: sessionId }),

  initSession: (sessionId) =>
    set((state) => {
      if (state.messagesBySession[sessionId]) return state;
      return {
        messagesBySession: {
          ...state.messagesBySession,
          [sessionId]: [],
        },
      };
    }),

  migrateSession: (fromId, toId) =>
    set((state) => {
      const msgs = state.messagesBySession[fromId] ?? [];
      const { [fromId]: _, ...rest } = state.messagesBySession;
      return {
        messagesBySession: { ...rest, [toId]: msgs },
        activeSessionId:
          state.activeSessionId === fromId ? toId : state.activeSessionId,
      };
    }),

  addUserMessage: (text) =>
    set((state) => {
      if (!state.activeSessionId) return state;
      const msgs = getMessages(state);
      return setMessages(state, [
        ...msgs,
        {
          id: nextId(),
          role: "user",
          content: [{ type: "text", text }],
          timestamp: Date.now(),
        },
      ]);
    }),

  addAssistantText: (text, targetSessionId?) =>
    set((state) => {
      const sid = targetSessionId ?? state.activeSessionId;
      if (!sid) return state;
      const msgs = getMessages(state, sid);
      return setMessages(state, [
        ...msgs,
        {
          id: nextId(),
          role: "assistant",
          content: [{ type: "text", text }],
          timestamp: Date.now(),
        },
      ], sid);
    }),

  appendToLastAssistant: (text, targetSessionId?) =>
    set((state) => {
      const sid = targetSessionId ?? state.activeSessionId;
      if (!sid) return state;
      const msgs = [...getMessages(state, sid)];
      const last = msgs[msgs.length - 1];
      if (last && last.role === "assistant") {
        const lastContent = last.content[last.content.length - 1];
        if (lastContent && lastContent.type === "text") {
          const updated = { ...last };
          updated.content = [...last.content];
          const updatedContent = {
            ...lastContent,
            text: lastContent.text + text,
          };
          updated.content[updated.content.length - 1] = updatedContent;
          msgs[msgs.length - 1] = updated;
          return setMessages(state, msgs, sid);
        }
        const updated = { ...last };
        updated.content = [...last.content, { type: "text" as const, text }];
        msgs[msgs.length - 1] = updated;
        return setMessages(state, msgs, sid);
      }
      return setMessages(state, [
        ...getMessages(state, sid),
        {
          id: nextId(),
          role: "assistant" as const,
          content: [{ type: "text" as const, text }],
          timestamp: Date.now(),
        },
      ], sid);
    }),

  addToolUse: (toolUseId, toolName, input, targetSessionId?) =>
    set((state) => {
      const sid = targetSessionId ?? state.activeSessionId;
      if (!sid) return state;
      const msgs = [...getMessages(state, sid)];
      const last = msgs[msgs.length - 1];
      const toolContent: MessageContent = {
        type: "tool_use",
        toolUseId,
        toolName,
        input,
      };

      if (last && last.role === "assistant") {
        const updated = { ...last };
        updated.content = [...last.content, toolContent];
        msgs[msgs.length - 1] = updated;
        return setMessages(state, msgs, sid);
      }

      return setMessages(state, [
        ...getMessages(state, sid),
        {
          id: nextId(),
          role: "assistant" as const,
          content: [toolContent],
          timestamp: Date.now(),
        },
      ], sid);
    }),

  addToolResult: (toolUseId, output, isError, targetSessionId?) =>
    set((state) => {
      const sid = targetSessionId ?? state.activeSessionId;
      if (!sid) return state;
      const msgs = [...getMessages(state, sid)];
      const last = msgs[msgs.length - 1];
      const resultContent: MessageContent = {
        type: "tool_result",
        toolUseId,
        output,
        isError,
      };

      if (last && last.role === "assistant") {
        const updated = { ...last };
        updated.content = [...last.content, resultContent];
        msgs[msgs.length - 1] = updated;
        return setMessages(state, msgs, sid);
      }

      return setMessages(state, [
        ...getMessages(state, sid),
        {
          id: nextId(),
          role: "assistant" as const,
          content: [resultContent],
          timestamp: Date.now(),
        },
      ], sid);
    }),

  addSystemMessage: (text, targetSessionId?) =>
    set((state) => {
      const sid = targetSessionId ?? state.activeSessionId ?? "";
      const msgs = state.messagesBySession[sid] ?? [];
      return {
        messagesBySession: {
          ...state.messagesBySession,
          [sid]: [
            ...msgs,
            {
              id: nextId(),
              role: "system",
              content: [{ type: "text", text }],
              timestamp: Date.now(),
            },
          ],
        },
      };
    }),

  setStreaming: (streaming, targetSessionId?) =>
    set((state) => {
      const sid = targetSessionId ?? state.activeSessionId ?? "";
      return {
        streamingBySession: {
          ...state.streamingBySession,
          [sid]: streaming,
        },
      };
    }),

  clearMessages: () =>
    set((state) => {
      const sid = state.activeSessionId;
      if (!sid) return { streamingBySession: {} };
      return {
        messagesBySession: {
          ...state.messagesBySession,
          [sid]: [],
        },
        streamingBySession: {
          ...state.streamingBySession,
          [sid]: false,
        },
      };
    }),
}));

const EMPTY_MESSAGES: ConversationMessage[] = [];

export const selectActiveMessages = (
  s: MessageState,
): ConversationMessage[] =>
  s.messagesBySession[s.activeSessionId ?? ""] ?? EMPTY_MESSAGES;

export const selectIsStreaming = (s: MessageState): boolean =>
  s.streamingBySession[s.activeSessionId ?? ""] ?? false;
