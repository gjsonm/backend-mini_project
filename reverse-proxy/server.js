import https from "node:https";
import http from "node:http";
import fs, { readFileSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const privateKeyPath = path.resolve(import.meta.dirname, "server.key");
const certPath = path.resolve(import.meta.dirname, "server.crt");

const privateKey = fs.readFileSync(privateKeyPath);
const cert = fs.readFileSync(certPath);

const activeSession = new Set();

const proxy = new https.Server({
  key: privateKey,
  cert: cert,
});

const contentServer = "localhost";
const port = 3001;

proxy.on("request", (req, res) => {
  const method = req.method;
  const path = req.url;

  //Untuk buka hal Login
  if (method === "GET" && path === "/login") {
    const cookies = req.headers.cookie || "";

    const sessionCookie = cookies
      .split(";")
      .map((c) => c.trim())
      .find((data) => data.startsWith("sessionId="));
    const id = sessionCookie ? sessionCookie.split("=")[1] : null;

    if (activeSession.has(id)) {
      res.writeHead(302, {
        Location: "/statistics",
      });
      res.end();
    } else {
      const loginPage = fs.readFileSync("./login.html");
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(loginPage);
    }
  }
  //Untuk proses login
  else if (method === "POST" && path === "/login") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", () => {
      const url = new URLSearchParams(body);

      const usernameParams = url.get("username") || "";
      const passwordParams = url.get("password") || "";
      const user = JSON.parse(
        fs.readFileSync("./data/credential.json", "utf8"),
      );

      if (
        usernameParams === user.username &&
        user.password ===
          crypto.scryptSync(passwordParams, "salt", 64).toString("hex")
      ) {
        const sessionId = crypto.randomBytes(32).toString("hex");
        activeSession.add(sessionId);

        res.writeHead(302, {
          "Content-Type": "text/plain",
          "Set-Cookie": `sessionId=${sessionId}; SameSite=strict; HttpOnly; Secure; Max-Age=600`,
          Location: "/statistics",
        });
        res.end();
      } else {
        res.writeHead(401, { "Content-Type": "text/plain" });
        res.end("Username atau password salah");
      }
    });
  }
  //Untuk halaman statatistik
  else if (method === "GET" && path === "/statistics") {
    const cookies = req.headers.cookie || "";

    const sessionCookie = cookies
      .split(";")
      .map((c) => c.trim())
      .find((data) => data.startsWith("sessionId="));
    const id = sessionCookie ? sessionCookie.split("=")[1] : null;

    if (!activeSession.has(id)) {
      res.writeHead(302, {
        Location: "/login",
      });
      res.end();
    } else {
      try {
        const stats = getStats();
        const html = createHTML(stats);
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
      } catch (error) {
        console.log("Error:", error.message);
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("Gagal memuat statistik");
      }
    }
  } else {
    const clientIP = getIP(req);
    const isAllowed = checkLog({ ip: clientIP, path: path });

    //Cek apakah sudah sering
    if (!isAllowed) {
      res.writeHead(429, { "Content-Type": "text/plain" });
      res.end(`Kalau request Path : "${path}", jangan sering-sering mas!`);
      return;
    }

    //Tulis log
    writeLog({ ip: clientIP, path: path });

    const contentReq = http.request({
      host: contentServer,
      port: port,
      method: method,
      path: path,
      headers: req.headers,
    });

    // Cegah crash
    contentReq.on("error", (err) => {
      console.error("Reverse Proxy Error:", err.message);
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Bad Gateway: Server Mati!" }));
    });

    contentReq.on("response", (contentRes) => {
      res.writeHead(contentRes.statusCode, contentRes.headers);
      contentRes.pipe(res);
    });

    req.pipe(contentReq);
  }
});

//Mengosongkan file data.json saat server dijalankan
fs.writeFileSync("./data/data.json", "");

proxy.listen("3000", () => {
  console.log("https://localhost:3000 jalan");
});

function readDB() {
  //Cek apakah ad fileny ato kgk
  if (!fs.existsSync("./data/data.json")) {
    return [];
  }
  const data = fs.readFileSync("./data/data.json", "utf8");
  return data ? JSON.parse(data) : [];
}
//Menulis log baru ke file data.json
//Format : IP, Timestamp(WIB), Path
function writeLog(logData) {
  const data = readDB();
  const newLog = {
    ip: logData.ip,
    timestamp: new Date().toLocaleString("sv-SE", {
      timeZone: "Asia/Jakarta",
    }),
    path: logData.path,
  };
  data.push(newLog);
  fs.writeFileSync("./data/data.json", JSON.stringify(data, null, 3));
}

//mengecek apakah di DB sudah ada log ip dan path yg sama
function checkLog(logData) {
  const data = readDB();
  //Mengambil log untuk ip dan path yang sama dengan logData
  let newData = data.filter(
    (log) => log.ip === logData.ip && log.path === logData.path,
  );
  //Mengecek apakah ada log yang sama dalam 20 detik terakhir
  if (newData.length > 0) {
    //Mengecek ke 20 detik terakhir
    const waktuTerakhir = new Date(Date.now() - 20000).toLocaleString("sv-SE", {
      timeZone: "Asia/Jakarta",
    });
    let daftarWaktu20 = newData.filter((log) => log.timestamp >= waktuTerakhir);
    // Tolak jika sudah lebih dari 3 request dalam 20 detik terakhir
    if (daftarWaktu20.length > 2) {
      return false;
    }
  }
  return true;
}

function getIP(req) {
  let ip = req.socket.remoteAddress || "";

  // Ganti IPv6 localhost ke IPv4 localhost
  if (ip === "::1") {
    return "127.0.0.1";
  }

  //Konversi IPv6 ke IPv4
  if (ip.startsWith("::ffff:")) {
    return ip.slice(7);
  }

  return ip;
}

function getStats() {
  const data = readDB();
  const counts = new Map();

  for (const log of data) {
    const key = `${log.ip}|${log.path}`;
    const current = counts.get(key) || {
      ip: log.ip,
      path: log.path,
      total: 0,
      lastAccess: log.timestamp,
    };
    current.total += 1;
    current.lastAccess = log.timestamp;
    counts.set(key, current);
  }

  return Array.from(counts.values());
}

function createHTML(stats) {
  const rows = stats
    .map(
      (item) => `
      <tr>
        <td>${item.ip}</td>
        <td>${item.path}</td>
        <td>${item.total}</td>
        <td>${item.lastAccess}</td>
      </tr>`,
    )
    .join("");

  const template = fs.readFileSync("./statistics.html", "utf8");
  return template.replace(
    "<!--ROWS-->",
    rows || '<tr><td colspan="4">Belum ada data request.</td></tr>',
  );
}
