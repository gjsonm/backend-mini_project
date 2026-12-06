import fs from "node:fs"
import http from "node:http"

const server = new http.Server();

server.on("request", (req, res) => {
    const method = req.method;
    const path = req.url;

    if (method === "GET" && path === "/") {
        const indexHtml = fs.createReadStream("./index.html");
        res.writeHead(200);
        indexHtml.pipe(res);
    } else if (method === "GET" && path === "/about") {
        const aboutHtml = fs.createReadStream("./about.html");
        res.writeHead(200);
        aboutHtml.pipe(res);
    } else {
        const helpHtml = fs.createReadStream("./help.html");
        res.writeHead(200);
        helpHtml.pipe(res);
    }
});

server.listen(3001);