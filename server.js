"use strict";

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ["GET", "POST"],
  },
});

// Serve all static files from the project root
app.use(express.static(path.join(__dirname)));

// In-memory message history (last 50 messages)
const MAX_HISTORY = 50;
const messageHistory = [];

// Monotonically increasing message counter for unique IDs
let msgCounter = 0;

// Track connected users
let onlineCount = 0;

io.on("connection", (socket) => {
  onlineCount++;
  io.emit("user_count", onlineCount);

  // Send message history to the newly connected client
  socket.emit("history", messageHistory);

  socket.on("chat_message", (data) => {
    // Basic validation
    const name = String(data.name || "Anonymous").slice(0, 30).trim() || "Anonymous";
    const text = String(data.text || "").slice(0, 500).trim();
    if (!text) return;

    const msg = {
      id: String(++msgCounter),
      name,
      text,
      timestamp: new Date().toISOString(),
    };

    // Store in history
    messageHistory.push(msg);
    if (messageHistory.length > MAX_HISTORY) {
      messageHistory.shift();
    }

    // Broadcast to all clients including sender
    io.emit("chat_message", msg);
  });

  socket.on("disconnect", () => {
    onlineCount = Math.max(0, onlineCount - 1);
    io.emit("user_count", onlineCount);
  });
});

server.listen(PORT, () => {
  console.log(`Global Conflict Monitor running at http://localhost:${PORT}`);
});
