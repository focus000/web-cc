import { randomBytes } from "crypto";
import { existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import fastifyStatic from "@fastify/static";
import fastifyCors from "@fastify/cors";
import { handleWebSocketConnection } from "./ws/handler.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const PORT = parseInt(process.env.PORT ?? "3001", 10);
const HOST = process.env.HOST ?? "0.0.0.0";
const TOKEN =
  process.env.WEB_CC_TOKEN || randomBytes(24).toString("base64url");

async function start() {
  const app = Fastify({ logger: true });

  await app.register(fastifyCors, { origin: true });
  await app.register(fastifyWebsocket);

  // Serve static client files if the build exists
  const clientDist = resolve(__dirname, "../../client/dist");
  if (existsSync(clientDist)) {
    await app.register(fastifyStatic, {
      root: clientDist,
      prefix: "/",
      wildcard: false,
    });

    // SPA fallback: serve index.html for all non-API routes
    app.setNotFoundHandler((_req, reply) => {
      reply.sendFile("index.html");
    });
  }

  // WebSocket endpoint with token auth
  app.get("/ws", { websocket: true }, (socket, req) => {
    // Validate token from query string
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    const clientToken = url.searchParams.get("token");

    if (clientToken !== TOKEN) {
      socket.send(
        JSON.stringify({ type: "error", message: "Invalid or missing token" }),
      );
      socket.close(4001, "Unauthorized");
      return;
    }

    handleWebSocketConnection(socket);
  });

  app.get("/health", async () => ({ status: "ok" }));

  try {
    await app.listen({ port: PORT, host: HOST });

    const localUrl = `http://localhost:${PORT}`;
    console.log("\n" + "=".repeat(60));
    console.log("  Web-CC Server is running!");
    console.log("=".repeat(60));
    console.log(`\n  Local:   ${localUrl}`);
    console.log(`  Network: http://${HOST}:${PORT}`);
    console.log(`\n  Access Token: ${TOKEN}`);
    console.log(`\n  Full URL (copy this to remote browser):`);
    console.log(`  ${localUrl}?token=${TOKEN}`);
    console.log("\n" + "=".repeat(60) + "\n");
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
