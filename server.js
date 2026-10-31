/**
 * CHÙA ONLINE 3D — Node.js + Express + Socket.IO
 * Dữ liệu được lưu trong data/offerings.json.
 * Khi deploy Render, nên gắn Persistent Disk và đặt DATA_DIR=/var/data.
 */
const express = require("express");
const http = require("http");
const path = require("path");
const fs = require("fs");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: true, methods: ["GET", "POST"] },
  maxHttpBufferSize: 1e5
});

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "offerings.json");
const MAX_ITEMS = 250;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 8;
const rateBuckets = new Map();

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", "utf8");

function readItems() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
let offerings = readItems();

function persist() {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(offerings.slice(-MAX_ITEMS), null, 2), "utf8");
  fs.renameSync(temp, DATA_FILE);
}

function clean(value, max = 160) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function allowRate(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { start: now, count: 0 };
  if (now - bucket.start > RATE_WINDOW_MS) {
    bucket.start = now;
    bucket.count = 0;
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  return bucket.count <= RATE_MAX;
}

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.json({ limit: "12kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => res.json({ ok: true, service: "chua-online-3d" }));
app.get("/api/offerings", (req, res) => {
  res.json(offerings.slice(-60).reverse());
});

io.on("connection", (socket) => {
  socket.emit("community:init", offerings.slice(-40).reverse());
  socket.emit("community:count", io.engine.clientsCount);

  socket.on("offering:create", (payload, callback) => {
    const ip = socket.handshake.address || "unknown";
    if (!allowRate(ip)) {
      if (typeof callback === "function") callback({ ok: false, message: "Bạn thao tác hơi nhanh. Vui lòng đợi một chút nhé." });
      return;
    }

    const type = ["incense", "flower", "candle", "prayer"].includes(payload?.type) ? payload.type : "prayer";
    const name = clean(payload?.name || "Khách thập phương", 32) || "Khách thập phương";
    const dedication = clean(payload?.dedication, 80);
    const message = clean(payload?.message, 240);

    if (type === "prayer" && !message) {
      if (typeof callback === "function") callback({ ok: false, message: "Bạn hãy viết lời nguyện trước khi gửi." });
      return;
    }

    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type, name, dedication, message,
      createdAt: new Date().toISOString()
    };
    offerings.push(item);
    offerings = offerings.slice(-MAX_ITEMS);

    try { persist(); } catch (error) {
      console.error("Không thể lưu dữ liệu:", error.message);
      if (typeof callback === "function") callback({ ok: false, message: "Máy chủ chưa lưu được lời gửi. Hãy thử lại sau." });
      return;
    }

    io.emit("community:new", item);
    io.emit("community:count", io.engine.clientsCount);
    if (typeof callback === "function") callback({ ok: true, item });
  });

  socket.on("disconnect", () => {
    io.emit("community:count", io.engine.clientsCount);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Chùa Online 3D đang chạy tại http://localhost:${PORT}`);
});
