import { useState, useEffect, useRef } from "react";
import { useSessionStore } from "../stores/session-store";
import { useMessageStore } from "../stores/message-store";

interface SessionSidebarProps {
  onNewSession: (cwd?: string) => void;
  onSwitchSession: (sessionId: string) => void;
}

export function SessionSidebar({
  onNewSession,
  onSwitchSession,
}: SessionSidebarProps) {
  const connected = useSessionStore((s) => s.connected);
  const cwd = useSessionStore((s) => s.cwd);
  const sessions = useSessionStore((s) => s.sessions);
  const projectDirs = useSessionStore((s) => s.projectDirs);
  const projectBasePath = useSessionStore((s) => s.projectBasePath);
  const activeSessionId = useMessageStore((s) => s.activeSessionId);

  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const pickerRef = useRef<HTMLDivElement>(null);

  const visibleSessions = sessions;

  // Auto-expand picker when no sessions exist and connected
  useEffect(() => {
    if (sessions.length === 0 && connected && projectDirs.length > 0) {
      setShowProjectPicker(true);
    }
  }, [sessions.length, connected, projectDirs.length]);

  // Close picker on outside click or Esc
  useEffect(() => {
    if (!showProjectPicker) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowProjectPicker(false);
    };
    const handleClick = (e: MouseEvent) => {
      if (
        pickerRef.current &&
        !pickerRef.current.contains(e.target as Node)
      ) {
        setShowProjectPicker(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClick);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClick);
    };
  }, [showProjectPicker]);

  const handlePickDir = (dir: string) => {
    onNewSession(`${projectBasePath}/${dir}`);
    setShowProjectPicker(false);
  };

  const handleCreateProject = () => {
    const name = newProjectName.trim();
    if (!name) return;
    onNewSession(`${projectBasePath}/${name}`);
    setNewProjectName("");
    setShowProjectPicker(false);
  };

  return (
    <div className="w-64 bg-gray-900 border-r border-gray-700 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-700">
        <h1 className="text-lg font-bold text-gray-100 flex items-center gap-2">
          <span className="text-xl">{">"}_</span>
          Web-CC
        </h1>
        <p className="text-xs text-gray-500 mt-1">Claude Code GUI</p>
      </div>

      {/* New session button + picker */}
      <div className="p-3 relative" ref={pickerRef}>
        <button
          onClick={() => setShowProjectPicker((v) => !v)}
          className="w-full px-3 py-2 border border-gray-600 rounded-lg text-sm text-gray-300 hover:bg-gray-800 hover:border-gray-500 transition-colors"
        >
          + New Session
        </button>

        {showProjectPicker && (
          <div className="absolute left-3 right-3 top-full mt-1 bg-gray-800 border border-gray-600 rounded-lg shadow-xl z-50 max-h-80 flex flex-col">
            <div className="p-2 text-xs text-gray-400 border-b border-gray-700">
              Select project directory
            </div>

            {/* Default option */}
            <button
              onClick={() => {
                onNewSession();
                setShowProjectPicker(false);
              }}
              className="px-3 py-2 text-sm text-left text-gray-300 hover:bg-gray-700 transition-colors border-b border-gray-700"
            >
              ~/projects (default)
            </button>

            {/* Existing project dirs */}
            <div className="flex-1 overflow-y-auto">
              {projectDirs.map((dir) => (
                <button
                  key={dir}
                  onClick={() => handlePickDir(dir)}
                  className="w-full px-3 py-2 text-sm text-left text-gray-300 hover:bg-gray-700 transition-colors"
                >
                  {dir}
                </button>
              ))}
              {projectDirs.length === 0 && (
                <div className="px-3 py-2 text-xs text-gray-500">
                  No project directories found
                </div>
              )}
            </div>

            {/* Create new project */}
            <div className="p-2 border-t border-gray-700 flex gap-2">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateProject();
                }}
                placeholder="New project name"
                className="flex-1 bg-gray-900 border border-gray-600 rounded px-2 py-1 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
              <button
                onClick={handleCreateProject}
                disabled={!newProjectName.trim()}
                className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Session list */}
      <div className="flex-1 overflow-y-auto px-3 space-y-1">
        {visibleSessions.map((session) => {
          const isActive = session.sessionId === activeSessionId;
          const folderName = session.cwd.split("/").pop() || session.cwd;
          return (
            <button
              key={session.sessionId}
              onClick={() => onSwitchSession(session.sessionId)}
              className={`w-full p-2 rounded-lg text-left transition-colors ${
                isActive
                  ? "bg-gray-800 border border-blue-500"
                  : "bg-gray-800/50 border border-transparent hover:border-gray-600"
              }`}
            >
              <div className="text-sm text-gray-200 truncate">
                {folderName}
              </div>
              {session.lastMessage && (
                <div className="text-xs text-gray-500 mt-1 truncate">
                  {session.lastMessage}
                </div>
              )}
              <div className="text-xs text-gray-600 mt-1">
                {session.sessionId.substring(0, 8)}...
              </div>
            </button>
          );
        })}
      </div>

      {/* Status bar */}
      <div className="p-3 border-t border-gray-700 space-y-1">
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`w-2 h-2 rounded-full ${connected ? "bg-green-400" : "bg-red-400"}`}
          />
          <span className="text-gray-400">
            {connected ? "Connected" : "Disconnected"}
          </span>
        </div>
        {cwd && (
          <div className="text-xs text-gray-500 truncate" title={cwd}>
            {cwd}
          </div>
        )}
      </div>
    </div>
  );
}
