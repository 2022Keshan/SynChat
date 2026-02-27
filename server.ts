import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  const PORT = 3000;

  // In-memory message history
  const messages: any[] = [];

  wss.on("connection", (ws: WebSocket) => {
    console.log("New client connected");

    // Send existing messages to the new client
    ws.send(JSON.stringify({ type: "history", data: messages }));

    ws.on("message", (data: string) => {
      try {
        const message = JSON.parse(data);
        
        if (message.type === "chat") {
          const chatMessage = {
            id: Date.now().toString(),
            user: message.user,
            text: message.text,
            timestamp: new Date().toISOString(),
          };
          
          messages.push(chatMessage);
          // Keep history manageable
          if (messages.length > 100) messages.shift();

          // Broadcast to all clients
          const broadcastData = JSON.stringify({ type: "chat", data: chatMessage });
          wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(broadcastData);
            }
          });
        }
      } catch (err) {
        console.error("Error processing message:", err);
      }
    });

    ws.on("close", () => {
      console.log("Client disconnected");
    });
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
