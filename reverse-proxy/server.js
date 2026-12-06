import http from "node:http";

const proxy = new http.Server();
const contentServer = "localhost";
const port = 3001
const mapping = new Map();

proxy.on("request", (req, res) => {
    const method = req.method;
    let path = req.url;
    const ip = req.socket.remoteAddress;

    const key = `${ip}|${path}`;
    if (path != "/favicon.ico") {
        const count = (mapping.get(key) ?? 0) + 1;
        mapping.set(key, count);
        console.log(Object.fromEntries(mapping));
    }
    
    function limiter(key) {
        const value = mapping.get(key);
        return value <= 3
    }

    if ( path != "/favicon.ico") {
        const allowed = limiter(key);
        console.log(allowed);
        if (!allowed) {
            path = "/help";
        }
    }

    const contentReq = http.request({
        host: contentServer,
        port: port,
        method: method,
        path: path,
        headers: req.headers,
    });
    
    contentReq.on("response", (contentRes) => {
        res.writeHead(contentRes.statusCode, contentRes.headers);
        contentRes.pipe(res);
    })

    req.pipe(contentReq);
});

proxy.listen("3000", "0.0.0.0", () => {
    console.log("http://localhost:3000 jalan");
});