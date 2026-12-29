# Web-CC

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

Web-based GUI for Claude Code — interact with Claude Agent SDK through a browser instead of the terminal.

Web-CC wraps `@anthropic-ai/claude-agent-sdk` behind a Fastify WebSocket server and renders structured tool-use events, streaming text, and conversation history in a React frontend. It ships as a Turborepo monorepo with three packages: **shared** (protocol types), **server** (Fastify + SDK), and **client** (React + Vite).

## Architecture

```
Browser (React)                         Node.js Server
┌─────────────────────────────────┐     ┌──────────────────────────────┐
│  Session sidebar │ Chat panel   │     │  Fastify + WebSocket Server  │
│  - Session list  │ - Bubbles    │     │                              │
│  - New session   │ - Streaming  │◄───►│  Session Manager             │
│                  │ - Tool cards │ WS  │  ├─ Claude Agent SDK          │
│                  │ - Markdown   │     │  └─ Message Bridge            │
│  ┌─────────────────────────────┐│     │                              │
│  │  Input area                 ││     └──────────────────────────────┘
│  └─────────────────────────────┘│
└─────────────────────────────────┘
```

## Quick Start

```bash
npm install
npm start          # build shared + client, then start server
```

Open the URL printed in the console (includes the auth token):

```
Server listening on http://0.0.0.0:3001
Access URL: http://localhost:3001?token=<TOKEN>
```

### Development

```bash
npm run dev          # Turbo: server + client with HMR

# Or run separately:
npm run dev:server   # Server with tsx watch
npm run dev:client   # Vite dev server (HMR on :5173)
```

### All Scripts

```bash
npm run build            # Build shared + client (production)
npm run build:shared     # Build shared types only
npm run build:client     # Build client only
npm start                # Build + start server
npm run serve            # Start server (skip build)
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS 3, Zustand 5 |
| Markdown | react-markdown + remark-gfm |
| Icons | lucide-react |
| Backend | Fastify 5 |
| Agent | @anthropic-ai/claude-agent-sdk |
| Monorepo | Turborepo |
| Language | TypeScript 5.7 (strict, ESM) |

## Project Structure

```
web-cc/
├── package.json              # Turborepo root, workspace scripts
├── turbo.json                # Build task graph
├── tsconfig.base.json        # Shared TS compiler options
└── packages/
    ├── shared/               # @web-cc/shared — protocol & type definitions
    │   └── src/
    │       ├── protocol.ts   # WebSocket message types (Server↔Client)
    │       └── types.ts      # ConversationMessage, content block types
    ├── server/               # @web-cc/server — Fastify backend
    │   └── src/
    │       ├── index.ts      # HTTP server, static serving, token auth
    │       ├── ws/handler.ts # WebSocket message routing
    │       └── agent/
    │           └── session-manager.ts  # Claude SDK session lifecycle
    └── client/               # @web-cc/client — React frontend
        └── src/
            ├── App.tsx               # Token gate + main layout
            ├── hooks/
            │   └── use-websocket.ts  # WS connection & reconnect
            ├── stores/
            │   ├── message-store.ts  # Conversation messages (Zustand)
            │   └── session-store.ts  # Session & connection state
            └── components/
                ├── ConversationPanel.tsx  # Message list + auto-scroll
                ├── MessageBubble.tsx      # User / assistant / system bubbles
                ├── ToolCard.tsx           # Collapsible tool-use card
                ├── InputArea.tsx          # Auto-expanding textarea
                ├── SessionSidebar.tsx     # Session list + status
                ├── MarkdownContent.tsx    # Markdown renderer
                └── CodeBlock.tsx         # Syntax-highlighted code + copy
```

## WebSocket Protocol

All messages are JSON over a single WebSocket connection at `/ws`.

### Server → Client

| Type | Description |
|---|---|
| `init` | Session created — carries `sessionId` and `cwd` |
| `assistant_text` | Streaming text chunk from Claude |
| `tool_use` | Claude invoked a tool (toolName, input) |
| `tool_result` | Tool execution output (or error) |
| `result` | Turn complete — includes `stopReason` |
| `error` | Error notification |
| `session_list` | List of known sessions |

### Client → Server

| Type | Description |
|---|---|
| `send_message` | User prompt text |
| `start_session` | Create / resume a session (optional `cwd`) |
| `list_sessions` | Request session list |

## Authentication

The server generates a random token on startup (or uses `WEB_CC_TOKEN` env var). Every WebSocket connection must include `?token=<TOKEN>`. The client extracts the token from the URL, stores it in `sessionStorage`, then strips it from the address bar.

Wrong token → WebSocket closed with code **4001**, no auto-reconnect.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server listen port |
| `HOST` | `0.0.0.0` | Server bind address |
| `WEB_CC_TOKEN` | *(random)* | Access token for WebSocket auth |

## Roadmap

- [ ] `canUseTool` permission bridge → browser approval UI
- [ ] Visual diff for Edit tool
- [ ] Process interruption
- [ ] True streaming of assistant text tokens
- [ ] File explorer sidebar
- [ ] Embedded terminal (xterm.js)
- [ ] `npx web-cc` one-command launch

## License

MITNC-1.0 (`LICENSE`)
