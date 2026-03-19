import { useEffect, useRef } from "react";
import { useMessageStore, selectActiveMessages, selectIsStreaming } from "../stores/message-store";
import { MessageBubble } from "./MessageBubble";
import { InputArea } from "./InputArea";

interface ConversationPanelProps {
  onSend: (text: string) => void;
}

export function ConversationPanel({ onSend }: ConversationPanelProps) {
  const messages = useMessageStore(selectActiveMessages);
  const activeSessionId = useMessageStore((s) => s.activeSessionId);
  const isStreaming = useMessageStore(selectIsStreaming);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto py-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full min-h-[60vh] text-gray-500">
              <div className="text-6xl mb-4">{">"}_</div>
              <h2 className="text-xl font-semibold text-gray-300 mb-2">
                Web-CC
              </h2>
              <p className="text-sm">
                {activeSessionId === null
                  ? "Select a project from the sidebar to start a session."
                  : "Send a message to get started."}
              </p>
            </div>
          )}
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
          {isStreaming && (
            <div className="flex justify-start mb-4 px-4">
              <div className="flex items-center gap-1 text-gray-400">
                <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
                <span
                  className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0.15s" }}
                />
                <span
                  className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0.3s" }}
                />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input area */}
      <InputArea onSend={onSend} />
    </div>
  );
}
