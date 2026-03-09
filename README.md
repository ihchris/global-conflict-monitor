# Global Conflict Monitor

Real-time interactive dashboard tracking active global conflicts, with a live global chat so users can interact around the world.

## Features

- 🗺️ Interactive world map with severity-coded conflict markers
- 📰 Live news feed from multiple sources (GDELT, Al Jazeera, BBC, Reuters)
- 💬 **Real-time global chat** — powered by Socket.IO WebSockets
- 📊 Conflict statistics and filtering

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v14 or later

### Install & Run

```bash
npm install
npm start
```

Then open **http://localhost:3000** in your browser.

### Environment Variables

| Variable         | Default | Description                                      |
|------------------|---------|--------------------------------------------------|
| `PORT`           | `3000`  | Port for the HTTP + WebSocket server             |
| `ALLOWED_ORIGIN` | `*`     | CORS allowed origin(s) for the WebSocket server. Set to your domain in production (e.g. `https://example.com`) |

### Chat

The floating **💬** button in the bottom-right corner opens the real-time global chat panel. Messages are visible to all connected users worldwide and the last 50 messages are kept in memory while the server is running.
