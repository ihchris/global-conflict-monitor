/**
 * chat.js — Real-time global chat powered by Socket.IO
 * Connects to the server started by server.js
 */

(function () {
  "use strict";

  // ── State ─────────────────────────────────────────────────────────────────
  let socket = null;
  let isOpen = false;
  let unreadCount = 0;
  let username = sessionStorage.getItem("gcm_chat_name") || "";

  // ── DOM refs (set after DOMContentLoaded) ─────────────────────────────────
  let toggleBtn, chatPanel, messagesEl, inputEl, nameEl, sendBtn, onlineEl, badgeEl;

  // ── Helpers ───────────────────────────────────────────────────────────────
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTime(iso) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
        hour12: false,
      }).format(new Date(iso)) + " UTC";
    } catch (_) {
      return "";
    }
  }

  function appendMessage(msg, animate) {
    const div = document.createElement("div");
    div.className = "chat-msg" + (animate ? " chat-msg-new" : "");
    div.innerHTML =
      '<div class="chat-msg-header">' +
        '<span class="chat-msg-name">' + escapeHtml(msg.name) + "</span>" +
        '<span class="chat-msg-time">' + formatTime(msg.timestamp) + "</span>" +
      "</div>" +
      '<div class="chat-msg-text">' + escapeHtml(msg.text) + "</div>";
    messagesEl.appendChild(div);
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function updateBadge() {
    if (unreadCount > 0 && !isOpen) {
      badgeEl.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
      badgeEl.style.display = "flex";
    } else {
      badgeEl.textContent = "";
      badgeEl.style.display = "none";
    }
  }

  // ── Connect to Socket.IO ──────────────────────────────────────────────────
  function connect() {
    if (typeof window.io !== "function") {
      setStatus("offline");
      const err = document.createElement("div");
      err.className = "chat-empty";
      err.textContent = "Chat unavailable — please open via the server (npm start).";
      messagesEl.appendChild(err);
      return;
    }
    // socket.io client is loaded from CDN (see index.html)
    socket = window.io();

    socket.on("connect", () => {
      setStatus("online");
    });

    socket.on("disconnect", () => {
      setStatus("offline");
    });

    socket.on("connect_error", () => {
      setStatus("offline");
    });

    socket.on("user_count", (count) => {
      onlineEl.textContent = count + " online";
    });

    socket.on("history", (msgs) => {
      messagesEl.innerHTML = "";
      if (msgs.length === 0) {
        const empty = document.createElement("div");
        empty.className = "chat-empty";
        empty.textContent = "No messages yet. Be the first to say hi!";
        messagesEl.appendChild(empty);
        return;
      }
      msgs.forEach((m) => appendMessage(m, false));
      scrollToBottom();
    });

    socket.on("chat_message", (msg) => {
      // Remove empty-state placeholder if present
      const empty = messagesEl.querySelector(".chat-empty");
      if (empty) empty.remove();

      appendMessage(msg, true);
      scrollToBottom();

      if (!isOpen) {
        unreadCount++;
        updateBadge();
      }
    });
  }

  function setStatus(state) {
    const dot = document.getElementById("chat-status-dot");
    if (!dot) return;
    dot.className = "chat-status-dot " + state;
  }

  // ── Send message ──────────────────────────────────────────────────────────
  function sendMessage() {
    const name = nameEl.value.trim() || "Anonymous";
    const text = inputEl.value.trim();
    if (!text || !socket || !socket.connected) return;

    // Persist chosen name
    sessionStorage.setItem("gcm_chat_name", name);
    username = name;

    socket.emit("chat_message", { name, text });
    inputEl.value = "";
    inputEl.focus();
  }

  // ── Toggle panel ──────────────────────────────────────────────────────────
  function openChat() {
    isOpen = true;
    chatPanel.classList.add("chat-open");
    toggleBtn.setAttribute("aria-expanded", "true");
    unreadCount = 0;
    updateBadge();
    inputEl.focus();
  }

  function closeChat() {
    isOpen = false;
    chatPanel.classList.remove("chat-open");
    toggleBtn.setAttribute("aria-expanded", "false");
  }

  function toggleChat() {
    if (isOpen) closeChat();
    else openChat();
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  function init() {
    toggleBtn = document.getElementById("chat-toggle-btn");
    chatPanel = document.getElementById("chat-panel");
    messagesEl = document.getElementById("chat-messages");
    inputEl = document.getElementById("chat-input");
    nameEl = document.getElementById("chat-name");
    sendBtn = document.getElementById("chat-send-btn");
    onlineEl = document.getElementById("chat-online-count");
    badgeEl = document.getElementById("chat-badge");

    if (!toggleBtn || !chatPanel) return; // chat HTML not present

    // Pre-fill saved username
    if (username) nameEl.value = username;

    toggleBtn.addEventListener("click", toggleChat);

    document.getElementById("chat-close-btn").addEventListener("click", closeChat);

    sendBtn.addEventListener("click", sendMessage);

    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    connect();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
