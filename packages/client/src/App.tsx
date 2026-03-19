import { useState, useEffect } from "react";
import { useWebSocket } from "./hooks/use-websocket";
import { ConversationPanel } from "./components/ConversationPanel";
import { SessionSidebar } from "./components/SessionSidebar";

function hasToken(): boolean {
  const params = new URLSearchParams(window.location.search);
  return !!(params.get("token") || sessionStorage.getItem("web-cc-token"));
}

function TokenGate() {
  const [token, setToken] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    sessionStorage.setItem("web-cc-token", token.trim());
    window.location.reload();
  };

  return (
    <div className="flex items-center justify-center h-screen bg-gray-950">
      <form
        onSubmit={handleSubmit}
        className="bg-gray-900 border border-gray-700 rounded-2xl p-8 w-full max-w-md mx-4"
      >
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">{">"}_</div>
          <h1 className="text-xl font-bold text-gray-100">Web-CC</h1>
          <p className="text-sm text-gray-400 mt-1">
            Enter the access token from the server console
          </p>
        </div>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Access Token"
          autoFocus
          className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 mb-4"
        />
        <button
          type="submit"
          disabled={!token.trim()}
          className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg font-medium transition-colors"
        >
          Connect
        </button>
      </form>
    </div>
  );
}

function MainApp() {
  const { sendMessage, send, switchSession } = useWebSocket();

  const handleNewSession = (cwd?: string) => {
    send({ type: "start_session", cwd });
  };

  return (
    <div className="flex h-screen bg-gray-950 text-gray-100">
      <SessionSidebar
        onNewSession={handleNewSession}
        onSwitchSession={switchSession}
      />
      <main className="flex-1 flex flex-col min-w-0">
        <ConversationPanel onSend={sendMessage} />
      </main>
    </div>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(hasToken);

  useEffect(() => {
    // Re-check on storage changes (e.g., from another tab)
    const check = () => setAuthenticated(hasToken());
    window.addEventListener("storage", check);
    return () => window.removeEventListener("storage", check);
  }, []);

  if (!authenticated) return <TokenGate />;
  return <MainApp />;
}
