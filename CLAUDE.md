# CLAUDE.md

See [README.md](./README.md) for project overview, architecture, scripts, and protocol details.

## Code Conventions

- **TypeScript strict mode** — `tsconfig.base.json` enables `strict: true`, all packages inherit it.
- **ESM only** — every `package.json` has `"type": "module"`. Use `import`/`export`, never `require`.
- **Shared types** — all WebSocket message types live in `@web-cc/shared` (`packages/shared/src/`). Both server and client import from this package.
- **Zustand v5** — stores must use a selector: `useMessageStore(s => s.messages)`. Never call `useMessageStore()` without one.
- **Tailwind CSS** — utility-first. Avoid creating CSS files; use Tailwind classes in JSX.

## Critical Constraints

### Protocol changes require three-package sync
When adding or modifying a WebSocket message type:
1. Define the type in `packages/shared/src/protocol.ts`
2. Handle sending/receiving in `packages/server/src/ws/handler.ts` and `packages/server/src/agent/session-manager.ts`
3. Handle receiving/sending in `packages/client/src/hooks/use-websocket.ts`

All three must stay in sync — a mismatch causes silent message drops.

### bypassPermissions is intentional (Phase 1)
`session-manager.ts` passes `permissionMode: "bypassPermissions"` via `baseOptions` shared by both first-query and resume paths. Do not remove the bypass without implementing the `canUseTool` permission bridge.

### Session state is in-memory only
`SessionManager` stores sessions in a `Map`. Server restart loses all sessions. Do not assume persistence.

### Client token flow
Token extracted from URL `?token=` → saved to `sessionStorage` → stripped from URL. The WebSocket hook reads from `sessionStorage`. Do not change this order.

## Verification

```bash
npm run build:shared     # 1. Types compile
npm run build:client     # 2. Client builds
npm run serve            # 3. Server starts — check for "Server listening"
# 4. Open access URL, send a message, confirm response renders
```
