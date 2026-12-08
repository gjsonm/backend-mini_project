import http from "node:http";
import fs from "node:fs";

const proxy = new http.Server();
const contentServer = "localhost";
const port = 3001;

proxy.on("request", (req, res) => {
  const method = req.method;
  const path = req.url;
  const clientIP = getIP(req);
  
  console.log(method +" "+ path)

  try {
    //Mengecek boleh lanjut atau tidak
    const isAllowed = checkLog({ ip: clientIP, path: path });
    writeLog({ ip: clientIP, path: path });
    if (!isAllowed) {
        res.writeHead(429, { "Content-Type": "text/plain" });
        res.end(`Kalau request Path : "${path}", jangan sering2 mas!`);
        return;
    }
  } catch (error) {
    console.log("Error:", error.message);
  }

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
});

proxy.listen("3000", () => {
  console.log("http://localhost:3000 jalan");
});

function readDB() {
  const data = fs.readFileSync("./data/data.json", "utf8");
  return data ? JSON.parse(data) : [];
}
//Menulis log baru ke file data.json
//Format : IP, Timestamp(WIB), Path
function writeLog(logData) {
  const data = readDB();
  const newLog = {
    ip: logData.ip,
    timestamp: new Date().toLocaleString("id-ID", {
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
    const waktuTerakhir = new Date(Date.now() - 20000).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
    });
    let daftarWaktu20 = newData.filter(
      (log) => log.timestamp >= waktuTerakhir
    );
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
