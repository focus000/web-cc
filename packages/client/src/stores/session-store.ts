import { create } from "zustand";
import type { SessionInfo } from "@web-cc/shared";

interface SessionState {
  currentSessionId: string | null;
  cwd: string;
  sessions: SessionInfo[];
  connected: boolean;
  projectDirs: string[];
  projectBasePath: string;

  setSessionId: (id: string) => void;
  setCwd: (cwd: string) => void;
  setSessions: (sessions: SessionInfo[]) => void;
  setConnected: (connected: boolean) => void;
  addOrUpdateSession: (session: SessionInfo) => void;
  setProjectDirs: (dirs: string[], basePath: string) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  currentSessionId: null,
  cwd: "",
  sessions: [],
  connected: false,
  projectDirs: [],
  projectBasePath: "",

  setSessionId: (id) => set({ currentSessionId: id }),
  setCwd: (cwd) => set({ cwd }),
  setSessions: (sessions) => set({ sessions }),
  setConnected: (connected) => set({ connected }),

  addOrUpdateSession: (session) =>
    set((state) => {
      const idx = state.sessions.findIndex(
        (s) => s.sessionId === session.sessionId,
      );
      if (idx >= 0) {
        const updated = [...state.sessions];
        updated[idx] = session;
        return { sessions: updated };
      }
      return { sessions: [...state.sessions, session] };
    }),

  setProjectDirs: (dirs, basePath) =>
    set({ projectDirs: dirs, projectBasePath: basePath }),
}));
