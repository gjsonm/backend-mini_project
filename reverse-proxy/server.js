import http from "node:http";

const proxy = new http.Server();
const contentServer = "localhost";
const port = 3001

proxy.on("request", (req, res) => {
    const method = req.method;
    const path = req.url;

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

proxy.listen("3000", () => {
    console.log("http://localhost:3000 jalan");
});